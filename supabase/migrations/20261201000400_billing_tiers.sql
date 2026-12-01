begin;

alter table public.pro_periods
  add column tier text not null default 'pro' check (tier in ('pro','influencer')),
  add column subscription_id uuid,
  add column effective_at timestamptz;
create index pro_period_subscription on public.pro_periods(subscription_id, starts_at, ends_at);

-- Only the winning checkout URL for a subscription and paid window is returned.
create table public.tier_upgrade_checkouts (
  subscription_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at>starts_at),
  owner_id uuid not null references auth.users on delete cascade,
  checkout_id uuid not null unique,
  amount integer not null check (amount>0),
  currency text not null check (currency in ('php','usd')),
  fulfilled_order_id uuid unique,
  processing_started_at timestamptz,
  renewal_synchronized boolean not null default false,
  primary key (subscription_id, starts_at)
);
alter table public.tier_upgrade_checkouts enable row level security;
revoke all on public.tier_upgrade_checkouts from public,anon,authenticated;
grant all on public.tier_upgrade_checkouts to service_role;

create function public.claim_tier_upgrade(p_checkout_id uuid,p_order_id uuid) returns text
language plpgsql set search_path='' as $$
declare receipt public.tier_upgrade_checkouts;
begin
  select * into strict receipt from public.tier_upgrade_checkouts where checkout_id=p_checkout_id for update;
  if receipt.fulfilled_order_id is not null and receipt.fulfilled_order_id<>p_order_id then
    raise exception 'Checkout was paid by a different order';
  end if;
  if receipt.renewal_synchronized then return 'done'; end if;
  if receipt.processing_started_at>now()-interval '60 seconds' then return 'busy'; end if;
  update public.tier_upgrade_checkouts set processing_started_at=now(),fulfilled_order_id=p_order_id
    where checkout_id=p_checkout_id;
  return 'claimed';
end $$;

create function public.complete_tier_upgrade(p_checkout_id uuid,p_order_id uuid,p_paid_at timestamptz) returns void
language plpgsql set search_path='' as $$
declare receipt public.tier_upgrade_checkouts;
begin
  select * into strict receipt from public.tier_upgrade_checkouts
    where checkout_id=p_checkout_id and fulfilled_order_id=p_order_id for update;
  if p_paid_at<receipt.starts_at or p_paid_at>=receipt.ends_at then raise exception 'Payment outside paid period'; end if;
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at,tier,subscription_id,effective_at)
    values(p_order_id,receipt.owner_id,receipt.starts_at,receipt.ends_at,'influencer',receipt.subscription_id,p_paid_at)
    on conflict(order_id) do nothing;
  update public.tier_upgrade_checkouts set renewal_synchronized=true where checkout_id=p_checkout_id;
end $$;
revoke all on function public.claim_tier_upgrade(uuid,uuid),public.complete_tier_upgrade(uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.claim_tier_upgrade(uuid,uuid),public.complete_tier_upgrade(uuid,uuid,timestamptz) to service_role;

-- Paid upgrades write another receipt for the same scan window. Event delivery
-- order must never replace a newer entitlement or renew the monthly allowance.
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
    'slots',case when tier<>'free' then 50 else 5 end,
    'concurrency',case when tier<>'free' then 3 else 1 end,
    'allowance',case when tier<>'free' then 1000 else 10 end,
    'used',(select count(*) from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=(tier<>'free') and status='ready'),
    'reserved',(select count(*) from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=(tier<>'free') and status in ('queued','running')))
  from bounds
$$;

commit;
