begin;

create table public.pro_periods (
  order_id uuid primary key,
  owner_id uuid not null references auth.users on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at)
);
create index pro_period_owner on public.pro_periods(owner_id, starts_at, ends_at);
create table public.scan_uploads (
  owner_id uuid references public.profiles on delete cascade,
  request_key uuid not null,
  expires_at timestamptz not null,
  source_id uuid references public.assets,
  primary key(owner_id, request_key)
);
create table public.outfit_days (
  owner_id uuid not null,
  day date not null,
  outfit_id uuid not null,
  worn boolean not null default false,
  primary key(owner_id, day),
  foreign key(owner_id,outfit_id) references public.outfits(owner_id,id) on delete cascade
);
alter table public.pro_periods enable row level security;
alter table public.scan_uploads enable row level security;
alter table public.outfit_days enable row level security;
revoke all on public.pro_periods,public.scan_uploads,public.outfit_days from public,anon,authenticated;
grant all on public.pro_periods,public.scan_uploads,public.outfit_days to service_role;

-- Keep each job in the allowance window in which it was submitted.
alter table public.ai_jobs add column scan_window timestamptz;
alter table public.ai_jobs add column scan_pro boolean not null default false;
update public.ai_jobs set scan_window=date_trunc('day',created_at,'Asia/Manila') where kind='extract';
create index ai_jobs_scan_window on public.ai_jobs(owner_id,scan_window,scan_pro,status) where kind='extract';

create function public.studio_plan(p_owner uuid) returns jsonb language sql stable set search_path='' as $$
  with period as (
    select starts_at, ends_at from public.pro_periods
    where owner_id=p_owner and starts_at<=now() and now()<ends_at
    order by starts_at desc limit 1
  ), bounds as (
    select exists(select from period) as pro,
      coalesce((select starts_at from period),date_trunc('day',now(),'Asia/Manila')) as start,
      coalesce((select ends_at from period),date_trunc('day',now(),'Asia/Manila')+interval '24 hours') as finish
  )
  select jsonb_build_object('pro',pro,'start',start,'reset',finish,
    'slots',case when pro then 50 else 5 end,'concurrency',case when pro then 3 else 1 end,
    'allowance',case when pro then 1000 else 10 end,
    'used',(select count(*) from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=pro and status='ready'),
    'reserved',(select count(*) from public.ai_jobs where owner_id=p_owner and kind='extract'
      and scan_window=start and scan_pro=pro and status in ('queued','running')))
  from bounds
$$;

create function public.enforce_wardrobe_slots() returns trigger language plpgsql set search_path='' as $$
declare cap integer;
begin
  if new.catalog_key is not null or new.archived then return null; end if;
  if tg_op='UPDATE' and not old.archived and old.slot=new.slot and old.owner_id=new.owner_id and old.catalog_key is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text,7));
  cap := (public.studio_plan(new.owner_id)->>'slots')::int;
  if (select count(*) from public.garments where owner_id=new.owner_id and slot=new.slot and catalog_key is null and not archived)>cap then
    raise exception 'Wardrobe limit reached for % (% slots)',new.slot,cap;
  end if;
  return null;
end $$;
create trigger wardrobe_capacity after insert or update on public.garments
for each row execute function public.enforce_wardrobe_slots();

create function public.reserve_scan(p_owner uuid,p_key uuid) returns text language plpgsql set search_path='' as $$
declare plan jsonb; active integer; uploads integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text,7));
  update public.ai_jobs set status='failed',error='Processing was interrupted. Retry your scan.'
    where owner_id=p_owner and status='running' and started_at<now()-interval '20 minutes';
  delete from public.scan_uploads where owner_id=p_owner and expires_at<=now();
  if exists(select from public.ai_jobs where owner_id=p_owner and request_key=p_key and kind='extract') then return 'submitted'; end if;
  if exists(select from public.scan_uploads where owner_id=p_owner and request_key=p_key) then return 'reserved'; end if;
  plan := public.studio_plan(p_owner);
  select count(*) into uploads from public.scan_uploads where owner_id=p_owner;
  select count(*) into active from public.ai_jobs where owner_id=p_owner and kind='extract' and status in ('queued','running');
  if active+uploads >= (plan->>'concurrency')::int then return 'wait'; end if;
  if (plan->>'used')::int+(plan->>'reserved')::int+uploads >= (plan->>'allowance')::int then return 'exhausted'; end if;
  insert into public.scan_uploads values(p_owner,p_key,now()+interval '5 minutes',null);
  return 'reserved';
end $$;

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
  insert into public.ai_jobs(owner_id,request_key,kind,source_id,outfit_id,reserved_cents,scan_window,scan_pro) values
    (p_owner,p_key,p_kind,case when p_kind='extract' then p_input end,case when p_kind='outfit_image' then p_input end,p_cost,
    (plan->>'start')::timestamptz,coalesce((plan->>'pro')::boolean,false)) returning id into existing.id;
  delete from public.scan_uploads where owner_id=p_owner and request_key=p_key;
  return existing.id;
end $$;

create function public.set_outfit_day(p_owner uuid,p_day date,p_outfit uuid,p_worn boolean) returns void language plpgsql set search_path='' as $$
begin
  if not (public.studio_plan(p_owner)->>'pro')::boolean then raise exception 'The weekly planner requires Pro'; end if;
  if p_worn then
    if p_day>(now() at time zone 'Asia/Manila')::date then raise exception 'Choose today or an earlier date'; end if;
    update public.outfit_days set worn=true where owner_id=p_owner and day=p_day and outfit_id=p_outfit;
    if not found then raise exception 'This planned outfit has changed'; end if;
  else
    if not exists(select from public.outfits where id=p_outfit and owner_id=p_owner and not archived) then raise exception 'Choose a saved outfit'; end if;
    insert into public.outfit_days(owner_id,day,outfit_id) values(p_owner,p_day,p_outfit)
      on conflict(owner_id,day) do update set outfit_id=excluded.outfit_id,worn=false where outfit_days.outfit_id<>excluded.outfit_id;
  end if;
end $$;

revoke all on function public.studio_plan(uuid), public.reserve_scan(uuid,uuid), public.set_outfit_day(uuid,date,uuid,boolean),public.enforce_wardrobe_slots() from public,anon,authenticated;
grant execute on function public.studio_plan(uuid), public.reserve_scan(uuid,uuid), public.set_outfit_day(uuid,date,uuid,boolean),public.enforce_wardrobe_slots() to service_role;
commit;
