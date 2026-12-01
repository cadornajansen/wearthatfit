begin;

create table public.founder_passes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '720 hours'),
  revoked_at timestamptz,
  welcome_visit uuid,
  email_attempted_at timestamptz,
  email_delivery_id text,
  check (expires_at = granted_at + interval '720 hours')
);
alter table public.founder_passes enable row level security;
revoke all on public.founder_passes from public, anon, authenticated, service_role;
grant select on public.founder_passes to service_role;
grant update(welcome_visit) on public.founder_passes to service_role;

-- A purchase can begin at the same instant as a grant. Keep their usage separate.
alter table public.ai_jobs add column scan_founder boolean not null default false;

create or replace function public.studio_plan(p_owner uuid) returns jsonb
language sql stable set search_path='' as $$
  with paid as (
    select starts_at, ends_at, tier from public.pro_periods
    where owner_id=p_owner and starts_at<=now() and now()<ends_at
      and coalesce(effective_at,starts_at)<=now()
    order by starts_at desc, coalesce(effective_at,starts_at) desc,
      (tier='influencer') desc, order_id limit 1
  ), founder as (
    select granted_at, expires_at, welcome_visit from public.founder_passes
    where owner_id=p_owner and revoked_at is null and granted_at<=now() and now()<expires_at
      and not exists (select from paid)
  ), bounds as (
    select coalesce((select tier from paid),(select 'pro'::text from founder),'free') as tier,
      coalesce((select tier from paid),'free') as billing_tier,
      (select expires_at from founder) as pass_end,
      coalesce((select starts_at from paid),(select granted_at from founder),date_trunc('day',now(),'Asia/Manila')) as start,
      coalesce((select ends_at from paid),(select expires_at from founder),date_trunc('day',now(),'Asia/Manila')+interval '24 hours') as finish
  )
  select jsonb_build_object('tier',tier,'billingTier',billing_tier,'founderPassExpiresAt',pass_end,
    'founderWelcomePending',exists(select from founder where welcome_visit is null),
    'pro',tier<>'free','start',start,'reset',finish,
    'canUseLaunchOffer',not exists(select from public.pro_periods where owner_id=p_owner),
    'slots',case tier when 'free' then 5 when 'pro' then 50 else null end,
    'concurrency',case when tier<>'free' then 3 else 1 end,
    'allowance',case tier when 'influencer' then 5000 when 'pro' then 1000 else 10 end,
    'used',usage.used,'reserved',usage.reserved)
  from bounds cross join lateral (
    select count(*) filter (where status='ready') as used,
      count(*) filter (where status in ('queued','running')) as reserved
    from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=(tier<>'free') and scan_founder=(pass_end is not null)
  ) usage
$$;

create or replace function public.enqueue_studio_job(p_owner uuid,p_key uuid,p_kind text,p_input uuid,p_daily integer,p_budget integer,p_cost integer)
returns uuid language plpgsql set search_path='' as $$
declare existing public.ai_jobs; utc_day timestamptz := date_trunc('day',now(),'UTC'); plan jsonb; admission text;
begin
  perform pg_advisory_xact_lock(915828);
  select * into existing from public.ai_jobs where owner_id=p_owner and request_key=p_key;
  if found then
    if existing.kind<>p_kind or coalesce(existing.source_id,existing.outfit_id)<>p_input then raise exception 'Request changed'; end if;
    return existing.id;
  end if;
  if p_kind='extract' then
    if not exists(select from public.assets where id=p_input and owner_id=p_owner and kind='source') then raise exception 'Invalid source'; end if;
    admission := public.reserve_scan(p_owner,p_key);
    if admission<>'reserved' then raise exception 'Scan %',admission; end if;
    plan := public.studio_plan(p_owner);
    if (plan->>'used')::int+(plan->>'reserved')::int >= (plan->>'allowance')::int then raise exception 'Scan exhausted'; end if;
  elsif p_kind='outfit_image' then
    if not exists(select from public.outfits where id=p_input and owner_id=p_owner and not archived) then raise exception 'Invalid outfit'; end if;
    if (select count(*) from public.ai_jobs where owner_id=p_owner and kind='outfit_image' and created_at>=utc_day)>=p_daily then raise exception 'Daily AI limit reached'; end if;
  else raise exception 'Invalid kind'; end if;
  if (select coalesce(sum(reserved_cents),0) from public.ai_jobs where created_at>=utc_day)+p_cost>p_budget then raise exception 'Service budget reached'; end if;
  insert into public.ai_jobs(owner_id,request_key,kind,source_id,outfit_id,reserved_cents,scan_window,scan_pro,scan_founder) values
    (p_owner,p_key,p_kind,case when p_kind='extract' then p_input end,case when p_kind='outfit_image' then p_input end,p_cost,
    (plan->>'start')::timestamptz,coalesce((plan->>'pro')::boolean,false),plan->>'founderPassExpiresAt' is not null) returning id into existing.id;
  delete from public.scan_uploads where owner_id=p_owner and request_key=p_key;
  return existing.id;
end $$;

-- Concurrent tabs compete for one welcome. A retry in the winning visit is safe.
create function public.claim_founder_welcome(p_owner uuid, p_visit uuid) returns timestamptz
language sql set search_path='' as $$
  update public.founder_passes set welcome_visit=p_visit
  where owner_id=p_owner and p_visit is not null and (welcome_visit is null or welcome_visit=p_visit)
    and revoked_at is null and granted_at<=now() and now()<expires_at
    and public.studio_plan(p_owner)->>'billingTier'='free'
  returning expires_at
$$;
revoke all on function public.claim_founder_welcome(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_founder_welcome(uuid,uuid) to service_role;

commit;
