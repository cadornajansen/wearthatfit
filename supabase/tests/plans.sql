-- Run against a disposable migrated database. All test rows roll back.
begin;
do $$
declare
  owner uuid := gen_random_uuid(); asset uuid; job uuid; item uuid; fit uuid; other uuid;
  key uuid := gen_random_uuid(); next_key uuid := gen_random_uuid(); period uuid := gen_random_uuid();
  plan jsonb; today date := (now() at time zone 'Asia/Manila')::date;
begin
  insert into auth.users(id) values(owner);
  insert into public.profiles(id,handle,display_name) values(owner,'test_'||left(owner::text,8),'Test');
  for i in 1..6 loop
    insert into public.assets(owner_id,kind,object_path,byte_size) values(owner,'garment',owner||'/'||i,1) returning id into item;
    if i<6 then
      insert into public.garments(owner_id,asset_id,name,slot,style) values(owner,item,'Top','top','Formal');
    else
      begin
        insert into public.garments(owner_id,asset_id,name,slot,style) values(owner,item,'Top','top','Formal');
        raise exception 'Sixth Free top was accepted';
      exception when others then if sqlerrm not like 'Wardrobe limit reached%' then raise; end if; end;
      insert into public.garments(owner_id,asset_id,name,slot,style) values(owner,item,'Pants','pants','Formal');
    end if;
  end loop;
  insert into public.assets(owner_id,kind,object_path,byte_size) values(owner,'source',owner||'/source',1) returning id into asset;
  assert public.reserve_scan(owner,key)='reserved';
  assert public.reserve_scan(owner,next_key)='wait';
  job:=public.enqueue_studio_job(owner,key,'extract',asset,1,5000,1);
  assert job=public.enqueue_studio_job(owner,key,'extract',asset,1,5000,1);
  assert (public.studio_plan(owner)->>'reserved')::int=1;
  update public.ai_jobs set status='failed' where id=job;
  assert (public.studio_plan(owner)->>'reserved')::int=0 and (public.studio_plan(owner)->>'used')::int=0;
  for i in 1..10 loop
    job:=public.enqueue_studio_job(owner,gen_random_uuid(),'extract',asset,1,5000,1);
    update public.ai_jobs set status='ready' where id=job;
  end loop;
  assert public.reserve_scan(owner,gen_random_uuid())='exhausted';
  assert (public.studio_plan(owner)->>'reset')::timestamptz=(today+1)::timestamp at time zone 'Asia/Manila';
  insert into public.pro_periods values(period,owner,now()-interval '30 days',now()+interval '1 day');
  for i in 1..3 loop
    job:=public.enqueue_studio_job(owner,gen_random_uuid(),'extract',asset,1,5000,1);
    perform public.claim_studio_job();
  end loop;
  assert (select count(*) from public.ai_jobs where owner_id=owner and status='running')=3;
  assert public.reserve_scan(owner,next_key)='wait';
  update public.ai_jobs set status='ready' where owner_id=owner and status='running';
  assert public.reserve_scan(owner,next_key)='reserved';
  insert into public.outfits(owner_id,pairing,title) values(owner,'A','First') returning id into fit;
  insert into public.outfits(owner_id,pairing,title) values(owner,'B','Second') returning id into other;
  perform public.set_outfit_day(owner,today,fit,false);
  perform public.set_outfit_day(owner,today,other,false);
  perform public.set_outfit_day(owner,today,other,true);
  assert exists(select from public.outfit_days where owner_id=owner and day=today and outfit_id=other and worn);
  assert (public.studio_plan(owner)->>'used')::int=3;
  update public.pro_periods set ends_at=now() where order_id=period;
  assert not (public.studio_plan(owner)->>'pro')::boolean;
  assert exists(select from public.outfit_days where owner_id=owner and worn);
  insert into public.pro_periods values(gen_random_uuid(),owner,now(),now()+interval '1 month');
  plan:=public.studio_plan(owner);
  assert (plan->>'allowance')::int-(plan->>'used')::int-(plan->>'reserved')::int=1000;
end $$;
rollback;
