-- Run against a migrated, disposable database.
begin;
do $$
declare
  member uuid := gen_random_uuid(); first_fit uuid; second_fit uuid; paid_period uuid := gen_random_uuid();
  today date := (now() at time zone 'Asia/Manila')::date;
  monday date := today + (8-extract(isodow from today)::integer);
  changes jsonb; conflict_day text;
begin
  insert into auth.users(id) values(member);
  insert into public.profiles(id,handle,display_name) values(member,'test_'||left(member::text,8),'Planner');
  insert into public.outfits(owner_id,pairing,title) values(member,'a','First') returning id into first_fit;
  insert into public.outfits(owner_id,pairing,title) values(member,'b','Second') returning id into second_fit;
  changes := jsonb_build_array(
    jsonb_build_object('day',monday,'action','set','outfitId',first_fit,'expected',null),
    jsonb_build_object('day',monday+1,'action','set','outfitId',second_fit,'expected',null));
  begin
    perform public.save_planner_days(member,monday,changes);
    raise exception 'Free member saved a draft';
  exception when sqlstate 'P4101' then null; end;
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at) values(paid_period,member,now()-interval '1 day',now()+interval '1 month');
  perform public.set_outfit_day(member,monday+1,first_fit,false);
  begin
    perform public.save_planner_days(member,monday,changes);
    raise exception 'A draft replaced an occupied date';
  exception when sqlstate 'P4103' then
    get stacked diagnostics conflict_day = pg_exception_detail;
    assert conflict_day = (monday+1)::text;
  end;
  assert not exists(select from public.outfit_days where owner_id=member and day=monday), 'Partial draft saved';
  perform public.save_planner_days(member,null,jsonb_build_array(jsonb_build_object(
    'day',monday+1,'action','clear','expected',first_fit)));
  perform public.save_planner_days(member,monday,changes);
  assert (select count(*) from public.outfit_days where owner_id=member)=2;
  begin
    perform public.set_outfit_day(member,monday,first_fit,true);
    raise exception 'Marked a future day worn';
  exception when sqlstate 'P4102' then null; end;
  perform public.set_outfit_day(member,today,first_fit,false);
  perform public.set_outfit_day(member,today,second_fit,false);
  perform public.set_outfit_day(member,today,second_fit,true);
  begin
    perform public.set_outfit_day(member,today,first_fit,false);
    raise exception 'Overwrote worn history';
  exception when sqlstate 'P4103' then null; end;
  begin
    perform public.save_planner_days(member,null,jsonb_build_array(jsonb_build_object(
      'day',today,'action','clear','expected',second_fit)));
    raise exception 'Cleared worn history';
  exception when sqlstate 'P4103' then null; end;
  assert (public.studio_plan(member)->>'used')::int=0;
  assert (public.studio_plan(member)->>'reserved')::int=0;
  update public.pro_periods set ends_at=now() where order_id=paid_period;
  assert exists(select from public.outfit_days where owner_id=member and worn and outfit_id=second_fit);
end $$;
rollback;
