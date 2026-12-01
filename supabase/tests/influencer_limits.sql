-- Run on an isolated migrated database. Even a failure rolls back the fixture.
begin;

create function pg_temp.add_garment(p_owner uuid, p_slot text) returns void
language plpgsql as $$
declare asset uuid;
begin
  insert into public.assets(owner_id,kind,object_path,byte_size)
    values(p_owner,'garment',p_owner||'/'||gen_random_uuid(),1) returning id into asset;
  insert into public.garments(owner_id,asset_id,name,slot,style)
    values(p_owner,asset,'Test piece',p_slot,'Formal');
end $$;

create function pg_temp.assert_full(p_owner uuid, p_slot text, cap integer) returns void
language plpgsql as $$
begin
  perform pg_temp.add_garment(p_owner,p_slot);
  raise exception 'Unexpectedly added another % (cap %)',p_slot,cap;
exception when raise_exception then
  if sqlerrm <> format('Wardrobe limit reached for %s (%s slots)',p_slot,cap) then raise; end if;
end $$;

do $$
declare
  owner uuid := gen_random_uuid();
  source uuid;
  last_scan uuid := gen_random_uuid();
  job uuid;
  window_start timestamptz := now()-interval '20 days';
  window_end timestamptz := now()+interval '10 days';
  plan jsonb;
begin
  insert into auth.users(id) values(owner);
  insert into public.profiles(id,handle,display_name)
    values(owner,'limits_'||left(owner::text,8),'Limits fixture');

  perform pg_temp.add_garment(owner,'top') from generate_series(1,5);
  perform pg_temp.assert_full(owner,'top',5);
  perform pg_temp.add_garment(owner,'pants') from generate_series(1,5);
  perform pg_temp.assert_full(owner,'pants',5);

  insert into public.pro_periods(order_id,owner_id,tier,starts_at,ends_at)
    values(gen_random_uuid(),owner,'pro',window_start,window_end);
  perform pg_temp.add_garment(owner,'top') from generate_series(6,50);
  perform pg_temp.assert_full(owner,'top',50);
  perform pg_temp.add_garment(owner,'pants') from generate_series(6,50);
  perform pg_temp.assert_full(owner,'pants',50);

  insert into public.assets(owner_id,kind,object_path,byte_size)
    values(owner,'source',owner||'/source',1) returning id into source;
  insert into public.ai_jobs(owner_id,request_key,kind,source_id,status,reserved_cents,scan_pro,scan_window)
    values(owner,gen_random_uuid(),'extract',source,'ready',1,true,window_start);
  insert into public.pro_periods(order_id,owner_id,tier,starts_at,ends_at,effective_at)
    values(gen_random_uuid(),owner,'influencer',window_start,window_end,now()-interval '1 day');
  plan := public.studio_plan(owner);
  assert plan->>'tier'='influencer' and (plan->>'allowance')::int=5000;
  assert (plan->>'used')::int=1 and (plan->>'start')::timestamptz=window_start;
  assert (plan->>'reset')::timestamptz=window_end;
  perform pg_temp.add_garment(owner,'top') from generate_series(51,55);
  perform pg_temp.add_garment(owner,'pants') from generate_series(51,55);

  insert into public.ai_jobs(owner_id,request_key,kind,source_id,status,reserved_cents,scan_pro,scan_window)
    select owner,gen_random_uuid(),'extract',source,'ready',1,true,window_start from generate_series(2,4999);
  assert public.reserve_scan(owner,last_scan)='reserved';
  assert public.reserve_scan(owner,last_scan)='reserved';
  assert public.reserve_scan(owner,gen_random_uuid())='exhausted';
  job := public.enqueue_studio_job(owner,last_scan,'extract',source,1,100000,1);
  assert job=public.enqueue_studio_job(owner,last_scan,'extract',source,1,100000,1);
  plan := public.studio_plan(owner);
  assert (plan->>'used')::int=4999 and (plan->>'reserved')::int=1;
  assert public.reserve_scan(owner,gen_random_uuid())='exhausted';
  update public.ai_jobs set status='failed' where id=job;
  last_scan := gen_random_uuid();
  assert public.reserve_scan(owner,last_scan)='reserved';
  job := public.enqueue_studio_job(owner,last_scan,'extract',source,1,100000,1);
  update public.ai_jobs set status='ready' where id=job;
  assert (public.studio_plan(owner)->>'used')::int=5000;
  assert public.reserve_scan(owner,gen_random_uuid())='exhausted';

  update public.pro_periods set ends_at=now()-interval '1 hour' where owner_id=owner;
  insert into public.pro_periods(order_id,owner_id,tier,starts_at,ends_at)
    values(gen_random_uuid(),owner,'influencer',now()-interval '1 hour',now()+interval '1 month');
  plan := public.studio_plan(owner);
  assert (plan->>'allowance')::int=5000 and (plan->>'used')::int=0 and (plan->>'reserved')::int=0;

  update public.pro_periods set ends_at=now() where owner_id=owner and ends_at>now();
  insert into public.pro_periods(order_id,owner_id,tier,starts_at,ends_at)
    values(gen_random_uuid(),owner,'pro',now()-interval '1 minute',now()+interval '1 month');
  assert public.studio_plan(owner)->>'tier'='pro';
  perform pg_temp.assert_full(owner,'top',50);
  perform pg_temp.assert_full(owner,'pants',50);
  update public.pro_periods set ends_at=now() where owner_id=owner and ends_at>now();
  assert public.studio_plan(owner)->>'tier'='free';
  perform pg_temp.assert_full(owner,'top',5);
  perform pg_temp.assert_full(owner,'pants',5);
  assert (select count(*) from public.garments where owner_id=owner and slot='top' and not archived)=55;
  assert (select count(*) from public.garments where owner_id=owner and slot='pants' and not archived)=55;
end $$;
rollback;
