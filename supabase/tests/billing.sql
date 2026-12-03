-- Run on a local migrated fixture. All accounts, receipts and changes roll back.
begin;
do $$
declare
  owner uuid:=gen_random_uuid(); sub uuid:=gen_random_uuid(); checkout uuid:=gen_random_uuid();
  charge uuid:=gen_random_uuid(); original uuid:=gen_random_uuid(); source uuid;
  pro_visit uuid:=gen_random_uuid(); influencer_visit uuid:=gen_random_uuid(); recovery_visit uuid:=gen_random_uuid();
  start_time timestamptz:=now()-interval '12 days'; end_time timestamptz:=now()+interval '18 days';
  start_plan jsonb; upgraded jsonb;
begin
  insert into auth.users(id) values(owner);
  insert into public.profiles(id,handle,display_name) values(owner,'bill_'||left(owner::text,8),'Billing fixture');
  assert (public.studio_plan(owner)->>'canUseLaunchOffer')::boolean;
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at,subscription_id)
    values(original,owner,start_time,end_time,sub);
  -- Older webhook versions omit the flag on first purchases and renewals.
  assert (select welcome_eligible from public.pro_periods where order_id=original);
  assert (public.reserve_member_welcome(gen_random_uuid(),pro_visit)->>'tier') is null;
  assert (public.reserve_member_welcome(owner,influencer_visit,'influencer')->>'tier') is null;
  assert (select welcome_visit is null from public.pro_periods where order_id=original);
  assert public.claim_member_welcome(owner,pro_visit,'pro')='pro';
  assert public.reserve_member_welcome(owner,pro_visit)->>'tier'='pro';
  assert (public.reserve_member_welcome(owner,recovery_visit)->>'retryAfterMs')::int between 1 and 60000;
  assert not public.acknowledge_member_welcome(owner,recovery_visit,'pro');
  update public.pro_periods set welcome_lease_until=now()-interval '1 second' where order_id=original;
  assert public.reserve_member_welcome(owner,recovery_visit)->>'tier'='pro';
  assert not public.acknowledge_member_welcome(owner,pro_visit,'pro');
  assert not public.acknowledge_member_welcome(gen_random_uuid(),recovery_visit,'pro');
  assert not public.acknowledge_member_welcome(owner,recovery_visit,'influencer');
  assert public.acknowledge_member_welcome(owner,recovery_visit,'pro');
  assert public.acknowledge_member_welcome(owner,recovery_visit,'pro');
  assert (public.reserve_member_welcome(owner,recovery_visit)->>'tier') is null;
  assert public.claim_member_welcome(owner,recovery_visit) is null;
  insert into public.assets(owner_id,kind,object_path,byte_size)
    values(owner,'source',owner||'/scan',1) returning id into source;
  insert into public.ai_jobs(owner_id,request_key,kind,status,source_id,reserved_cents,scan_pro,scan_window)
    values(owner,gen_random_uuid(),'extract','ready',source,1,true,start_time);
  start_plan:=public.studio_plan(owner);
  assert start_plan->>'tier'='pro' and (start_plan->>'used')::int=1;
  assert not (start_plan->>'canUseLaunchOffer')::boolean;
  insert into public.tier_upgrade_checkouts(subscription_id,owner_id,starts_at,ends_at,checkout_id,amount,currency)
    values(sub,owner,start_time,end_time,checkout,24000,'php');
  assert public.claim_tier_upgrade(checkout,charge)='claimed';
  assert public.claim_tier_upgrade(checkout,charge)='busy';
  assert public.studio_plan(owner)->>'tier'='pro';
  perform public.complete_tier_upgrade(checkout,charge,now()-interval '1 second');
  perform public.complete_tier_upgrade(checkout,charge,now()-interval '1 second');
  assert public.claim_tier_upgrade(checkout,charge)='done';
  upgraded:=public.studio_plan(owner);
  assert public.reserve_member_welcome(owner,influencer_visit,'influencer')->>'tier'='influencer';
  assert (public.reserve_member_welcome(owner,pro_visit)->>'retryAfterMs')::int>0;
  assert not has_function_privilege('authenticated','public.claim_member_welcome(uuid,uuid,text)','execute');
  assert not has_function_privilege('authenticated','public.reserve_member_welcome(uuid,uuid,text)','execute');
  assert not has_function_privilege('anon','public.acknowledge_member_welcome(uuid,uuid,text)','execute');
  assert upgraded->>'tier'='influencer' and (upgraded->>'allowance')::int=5000;
  assert upgraded->'slots'='null'::jsonb and (upgraded->>'concurrency')::int=3;
  assert upgraded->'used'=start_plan->'used' and upgraded->'start'=start_plan->'start' and upgraded->'reset'=start_plan->'reset';
  assert (select count(*) from public.pro_periods where owner_id=owner)=2;
  assert not has_function_privilege('authenticated','public.claim_tier_upgrade(uuid,uuid)','execute');
  assert not has_table_privilege('anon','public.tier_upgrade_checkouts','select');
  -- An interrupted welcome survives renewal, but a renewal never reopens it.
  update public.pro_periods set ends_at=now()-interval '1 hour' where owner_id=owner;
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at,subscription_id,tier)
    values(gen_random_uuid(),owner,now()-interval '1 hour',end_time,sub,'influencer');
  assert (select not welcome_eligible from public.pro_periods where owner_id=owner and ends_at=end_time);
  assert public.reserve_member_welcome(owner,influencer_visit)->>'tier'='influencer';
  assert public.acknowledge_member_welcome(owner,influencer_visit,'influencer');
  assert (public.reserve_member_welcome(owner,gen_random_uuid())->>'tier') is null;
  update public.pro_periods set ends_at=now() where owner_id=owner;
  assert (public.reserve_member_welcome(owner,influencer_visit)->>'tier') is null;
  assert public.studio_plan(owner)->>'tier'='free';
  assert not (public.studio_plan(owner)->>'canUseLaunchOffer')::boolean;
end $$;
rollback;
