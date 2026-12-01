-- All users, reservations, and plan changes roll back.
begin;
do $$
declare
  tester uuid := gen_random_uuid(); other uuid := gen_random_uuid();
  source uuid; fit uuid; job uuid; item uuid; visit uuid := gen_random_uuid();
  plan jsonb; pass_end timestamptz;
begin
  insert into auth.users(id) values(tester),(other);
  insert into public.profiles(id,handle,display_name) values(tester,'founder_test','Founder');
  insert into public.outfits(owner_id,pairing,title) values(tester,'A','Saved fit') returning id into fit;
  insert into public.assets(owner_id,kind,object_path,byte_size) values(tester,'source',tester||'/source',1) returning id into source;
  assert public.studio_plan(tester)->>'billingTier'='free';
  insert into public.founder_passes(owner_id) values(tester) returning expires_at into pass_end;
  insert into public.founder_passes(owner_id) values(tester) on conflict do nothing;
  plan := public.studio_plan(tester);
  assert plan->>'tier'='pro' and plan->>'billingTier'='free' and (plan->>'pro')::boolean;
  assert (plan->>'slots')::int=50 and (plan->>'concurrency')::int=3 and (plan->>'allowance')::int=1000;
  assert (plan->>'canUseLaunchOffer')::boolean and (plan->>'founderPassExpiresAt')::timestamptz=pass_end;
  assert pass_end=(plan->>'start')::timestamptz + interval '720 hours';
  assert (plan->>'founderWelcomePending')::boolean and public.claim_founder_welcome(other,visit) is null;
  assert public.claim_founder_welcome(tester,visit)=pass_end;
  assert public.claim_founder_welcome(tester,visit)=pass_end and public.claim_founder_welcome(tester,gen_random_uuid()) is null;
  assert not (public.studio_plan(tester)->>'founderWelcomePending')::boolean;

  perform public.set_outfit_day(tester,current_date-1,fit,false);
  perform public.set_outfit_day(tester,current_date-1,fit,true);
  for i in 1..6 loop
    insert into public.assets(owner_id,kind,object_path,byte_size) values(tester,'garment',tester||'/'||i,1) returning id into item;
    insert into public.garments(owner_id,asset_id,name,slot,style) values(tester,item,'Top','top','Formal');
  end loop;
  for i in 1..3 loop
    job:=public.enqueue_studio_job(tester,gen_random_uuid(),'extract',source,1,5000,1);
    assert (select scan_founder from public.ai_jobs where id=job);
  end loop;
  assert public.reserve_scan(tester,gen_random_uuid())='wait';
  update public.ai_jobs set status='ready' where owner_id=tester;
  insert into public.ai_jobs(owner_id,request_key,kind,source_id,status,reserved_cents,scan_pro,scan_founder,scan_window)
    select tester,gen_random_uuid(),'extract',source,'ready',1,true,true,(plan->>'start')::timestamptz from generate_series(4,1000);
  assert public.reserve_scan(tester,gen_random_uuid())='exhausted';
  job:=public.enqueue_studio_job(tester,gen_random_uuid(),'outfit_image',fit,1,5000,1);
  begin
    perform public.enqueue_studio_job(tester,gen_random_uuid(),'outfit_image',fit,1,5000,1);
    raise exception 'Allowed excess generations';
  exception when raise_exception then if sqlerrm<>'Daily AI limit reached' then raise; end if; end;

  -- Same start timestamp deliberately exercises isolation between the two allowances.
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at,tier)
    values(gen_random_uuid(),tester,now(),now()+interval '1 month','pro');
  plan:=public.studio_plan(tester);
  assert plan->>'billingTier'='pro' and plan->>'founderPassExpiresAt' is null and (plan->>'used')::int=0;
  job:=public.enqueue_studio_job(tester,gen_random_uuid(),'extract',source,1,5000,1);
  assert not (select scan_founder from public.ai_jobs where id=job);
  update public.pro_periods set tier='influencer' where owner_id=tester;
  assert public.studio_plan(tester)->>'tier'='influencer';
  delete from public.pro_periods where owner_id=tester;
  assert (public.studio_plan(tester)->>'used')::int=1000;
  update public.founder_passes set revoked_at=now() where owner_id=tester;
  assert public.studio_plan(tester)->>'tier'='free' and public.claim_founder_welcome(tester,visit) is null;
  update public.founder_passes set revoked_at=null, granted_at=now()-interval '720 hours',expires_at=now() where owner_id=tester;
  assert public.studio_plan(tester)->>'tier'='free';
  assert exists(select from public.outfit_days where owner_id=tester and outfit_id=fit and worn);
  assert exists(select from public.outfits where id=fit and not archived);
  assert (select count(*) from public.garments where owner_id=tester and not archived)=6;
  begin
    perform public.set_outfit_day(tester,current_date,fit,false);
    raise exception 'Allowed expired pass planner write';
  exception when raise_exception then if sqlerrm<>'The weekly planner requires Pro' then raise; end if; end;
  assert (public.studio_plan(tester)->>'allowance')::int=10 and (public.studio_plan(tester)->>'slots')::int=5;
end $$;

do $$
declare r text;
begin
  foreach r in array array['anon','authenticated'] loop
    assert not has_table_privilege(r,'public.founder_passes','select,insert,update,delete');
    assert not has_function_privilege(r,'public.claim_founder_welcome(uuid,uuid)','execute');
    assert not has_function_privilege(r,'public.studio_plan(uuid)','execute');
  end loop;
  assert not has_column_privilege('service_role','public.founder_passes','revoked_at','update');
  assert has_column_privilege('service_role','public.founder_passes','welcome_visit','update');
end $$;
rollback;
