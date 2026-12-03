begin;

alter table public.pro_periods
  add column welcome_lease_until timestamptz,
  add column welcome_presented_at timestamptz,
  alter column welcome_eligible drop default;

-- The previous release recorded a permanent claim. Honor those receipts.
update public.pro_periods set welcome_presented_at=now() where welcome_visit is not null;

-- A rolling release can still receive paid orders from the old webhook,
-- which omitted the eligibility field. Explicit decisions from the new webhook win.
create function public.infer_legacy_purchase_welcome() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.welcome_eligible := not exists (
    select from public.pro_periods
    where owner_id=new.owner_id and subscription_id is not distinct from new.subscription_id
  );
  return new;
end $$;
revoke all on function public.infer_legacy_purchase_welcome() from public,anon,authenticated;
create trigger infer_legacy_purchase_welcome before insert on public.pro_periods
for each row when (new.welcome_eligible is null)
execute function public.infer_legacy_purchase_welcome();

-- Seed one outstanding welcome for active paid members who missed the rollout,
-- using the same receipt precedence as studio_plan.
with active as (
  select distinct on (owner_id) * from public.pro_periods
  where starts_at<=now() and now()<ends_at and coalesce(effective_at,starts_at)<=now()
  order by owner_id, starts_at desc, coalesce(effective_at,starts_at) desc,
    (tier='influencer') desc, order_id
)
update public.pro_periods receipt set welcome_eligible=true from active
where receipt.order_id=active.order_id and not receipt.welcome_eligible and not exists (
  select from public.pro_periods seen
  where seen.owner_id=active.owner_id and seen.welcome_presented_at is not null
);

create function public.reserve_member_welcome(p_owner uuid, p_visit uuid, p_expected_tier text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  paid public.pro_periods;
  welcome public.pro_periods;
  reserved_at timestamptz;
begin
  select * into paid from public.pro_periods
  where owner_id=p_owner and starts_at<=now() and now()<ends_at and coalesce(effective_at,starts_at)<=now()
  order by starts_at desc, coalesce(effective_at,starts_at) desc, (tier='influencer') desc, order_id
  limit 1;
  if not found or p_visit is null or (p_expected_tier is not null and paid.tier<>p_expected_tier) then
    return '{"tier":null}'::jsonb;
  end if;

  -- Carry a pending welcome across renewals of the same plan. A tier change
  -- ends that run so an older Pro welcome cannot surface after a downgrade.
  select * into welcome from public.pro_periods
  where owner_id=p_owner and subscription_id is not distinct from paid.subscription_id
    and starts_at<=now() and coalesce(effective_at,starts_at)<=now()
    and (welcome_eligible or tier<>paid.tier)
  order by starts_at desc, coalesce(effective_at,starts_at) desc, (tier='influencer') desc, order_id
  limit 1 for update;
  if not found or welcome.tier<>paid.tier or welcome.welcome_presented_at is not null then
    return '{"tier":null}'::jsonb;
  end if;

  reserved_at := clock_timestamp();
  if welcome.welcome_visit is distinct from p_visit and welcome.welcome_lease_until>reserved_at then
    return jsonb_build_object('tier',null,'retryAfterMs',
      ceil(extract(epoch from (welcome.welcome_lease_until-reserved_at))*1000)::int);
  end if;
  update public.pro_periods set welcome_visit=p_visit, welcome_lease_until=reserved_at+interval '60 seconds'
  where order_id=welcome.order_id;
  return jsonb_build_object('tier',welcome.tier);
end $$;

-- A server briefly running the previous version cannot acknowledge display;
-- give it a recoverable lease, preserving its existing text response.
create or replace function public.claim_member_welcome(p_owner uuid, p_visit uuid, p_expected_tier text default null)
returns text language sql security invoker set search_path='' as $$
  select public.reserve_member_welcome(p_owner,p_visit,p_expected_tier)->>'tier'
$$;

create function public.acknowledge_member_welcome(p_owner uuid, p_visit uuid, p_tier text)
returns boolean language sql security invoker set search_path='' as $$
  with presented as (
    update public.pro_periods
    set welcome_presented_at=coalesce(welcome_presented_at,now()), welcome_lease_until=null
    where owner_id=p_owner and welcome_visit=p_visit and tier=p_tier and welcome_eligible
    returning order_id
  )
  select exists(select from presented)
$$;

revoke all on function public.reserve_member_welcome(uuid,uuid,text),public.acknowledge_member_welcome(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.reserve_member_welcome(uuid,uuid,text),public.acknowledge_member_welcome(uuid,uuid,text)
  to service_role;

commit;
