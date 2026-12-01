begin;

-- A week is one transaction. Serialize this owner's edits, including requests
-- from a tab still using the previous single-day planner.
create function public.save_planner_days(p_owner uuid, p_week date, p_changes jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb;
  target_day date;
  target_fit uuid;
  expected_fit uuid;
  current_day public.outfit_days%rowtype;
  today date := (now() at time zone 'Asia/Manila')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('planner:' || p_owner::text, 0));
  if not coalesce((public.studio_plan(p_owner)->>'pro')::boolean, false) then
    raise exception using errcode='P4101', message='Planner access has expired';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 7
    or (p_week is null and jsonb_array_length(p_changes) <> 1)
    or (p_week is not null and extract(isodow from p_week) <> 1) then
    raise exception using errcode='P4102', message='Invalid planner request';
  end if;
  for item in select value from jsonb_array_elements(p_changes) order by value->>'day' loop
    target_day := (item->>'day')::date;
    target_fit := (item->>'outfitId')::uuid;
    expected_fit := (item->>'expected')::uuid;
    if target_day is null or not (item ? 'expected') or coalesce(item->>'action','') not in ('set','clear','wear')
      or (p_week is not null and (target_day < today or target_day not between p_week and p_week+6
        or item->>'action' <> 'set' or expected_fit is not null)) then
      raise exception using errcode='P4102', message='Invalid planner day', detail=coalesce(target_day::text,'');
    end if;
    select * into current_day from public.outfit_days where owner_id=p_owner and day=target_day for update;
    if current_day.outfit_id is distinct from expected_fit then
      raise exception using errcode='P4103', message='This date has changed', detail=target_day::text;
    end if;
    if item->>'action' = 'wear' then
      if current_day.outfit_id is null or target_day > today then
        raise exception using errcode='P4102', message='Choose a planned outfit today or earlier';
      end if;
      update public.outfit_days set worn=true where owner_id=p_owner and day=target_day;
    elsif current_day.worn then
      raise exception using errcode='P4103', message='Worn outfits are part of your history', detail=target_day::text;
    elsif item->>'action' = 'clear' then
      delete from public.outfit_days where owner_id=p_owner and day=target_day;
    else
      perform 1 from public.outfits where id=target_fit and owner_id=p_owner and not archived for share;
      if not found then
        raise exception using errcode='P4104', message='Choose an available saved outfit', detail=target_day::text;
      end if;
      insert into public.outfit_days(owner_id,day,outfit_id) values(p_owner,target_day,target_fit)
        on conflict(owner_id,day) do update set outfit_id=excluded.outfit_id;
    end if;
  end loop;
end $$;

create or replace function public.set_outfit_day(p_owner uuid,p_day date,p_outfit uuid,p_worn boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare expected uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('planner:' || p_owner::text, 0));
  select outfit_id into expected from public.outfit_days where owner_id=p_owner and day=p_day;
  perform public.save_planner_days(p_owner,null,jsonb_build_array(jsonb_build_object(
    'day',p_day,'outfitId',p_outfit,'expected',case when p_worn then p_outfit else expected end,
    'action',case when p_worn then 'wear' else 'set' end)));
end $$;
revoke all on function public.save_planner_days(uuid,date,jsonb) from public,anon,authenticated;
grant execute on function public.save_planner_days(uuid,date,jsonb) to service_role;
commit;
