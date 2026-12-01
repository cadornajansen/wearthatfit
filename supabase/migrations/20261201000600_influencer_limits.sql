begin;

create or replace function public.studio_plan(p_owner uuid) returns jsonb
language sql stable set search_path='' as $$
  with period as (
    select starts_at, ends_at, tier from public.pro_periods
    where owner_id=p_owner and starts_at<=now() and now()<ends_at
      and coalesce(effective_at,starts_at)<=now()
    order by starts_at desc, coalesce(effective_at,starts_at) desc,
      (tier='influencer') desc, order_id limit 1
  ), bounds as (
    select coalesce((select tier from period),'free') as tier,
      coalesce((select starts_at from period),date_trunc('day',now(),'Asia/Manila')) as start,
      coalesce((select ends_at from period),date_trunc('day',now(),'Asia/Manila')+interval '24 hours') as finish
  )
  select jsonb_build_object('tier',tier,'pro',tier<>'free','start',start,'reset',finish,
    'canUseLaunchOffer',not exists(select from public.pro_periods where owner_id=p_owner),
    'slots',case tier when 'free' then 5 when 'pro' then 50 else null end,
    'concurrency',case when tier<>'free' then 3 else 1 end,
    'allowance',case tier when 'influencer' then 5000 when 'pro' then 1000 else 10 end,
    'used',(select count(*) from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=(tier<>'free') and status='ready'),
    'reserved',(select count(*) from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=(tier<>'free') and status in ('queued','running')))
  from bounds
$$;

create or replace function public.enforce_wardrobe_slots() returns trigger
language plpgsql set search_path='' as $$
declare cap integer;
begin
  if new.catalog_key is not null or new.archived then return null; end if;
  if tg_op='UPDATE' and not old.archived and old.slot=new.slot
    and old.owner_id=new.owner_id and old.catalog_key is null then return null; end if;

  cap := (public.studio_plan(new.owner_id)->>'slots')::int;
  if cap is null then return null; end if;

  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text,7));
  if (select count(*) from public.garments where owner_id=new.owner_id
    and slot=new.slot and catalog_key is null and not archived)>cap then
    raise exception 'Wardrobe limit reached for % (% slots)',new.slot,cap;
  end if;
  return null;
end $$;

commit;
