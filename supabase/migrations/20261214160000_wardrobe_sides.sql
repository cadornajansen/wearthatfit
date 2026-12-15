begin;

-- Older deployments still grant access to the entire public profile.
revoke select on public.profiles from anon, authenticated;
grant select (id, handle, display_name, bio, avatar_id, setup_complete, wardrobe_onboarding_pending)
  on public.profiles to anon, authenticated;
alter table public.profiles
  add column side_views_seen_at timestamptz,
  add column side_views_enabled boolean not null default false,
  add check (not side_views_enabled or side_views_seen_at is not null);

alter table public.assets
  drop constraint assets_kind_check,
  add constraint assets_kind_check check (kind in (
    'garment','source','candidate','generated','cover','thumbnail','avatar','garment_side'
  ));
alter table public.garments
  add column side_asset_id uuid,
  add foreign key (owner_id, side_asset_id) references public.assets(owner_id, id),
  add check (side_asset_id is null or (asset_id is not null and side_asset_id <> asset_id));

alter table public.ai_jobs
  drop constraint ai_jobs_kind_check,
  drop constraint ai_jobs_check,
  add constraint ai_jobs_kind_check check (kind in ('extract','outfit_image','five_fits','side_preview')),
  add constraint ai_jobs_check check (
    (kind in ('extract','side_preview') and source_id is not null and outfit_id is null) or
    (kind = 'outfit_image' and outfit_id is not null and source_id is null) or
    (kind = 'five_fits' and source_id is null and outfit_id is null)
  ),
  add column side_has_file boolean not null default false;

-- A failed attempt blocks another paid request until the owner explicitly retries it.
create unique index side_preview_per_front on public.ai_jobs(owner_id, source_id)
  where kind = 'side_preview' and reviewed_at is null;
create unique index side_preview_active on public.ai_jobs(owner_id)
  where kind = 'side_preview' and status in ('queued','running');
create index side_preview_history on public.ai_jobs(owner_id, created_at) where kind = 'side_preview';
-- Idle worker polls also check the UTC budget. Avoid scanning all prior days.
create index ai_jobs_daily_budget on public.ai_jobs(created_at) include (reserved_cents);
create index side_preview_cleanup on public.ai_jobs(created_at)
  where kind = 'side_preview' and status = 'failed' and side_has_file;
create index missing_side_views on public.garments(owner_id, asset_id)
  where not archived and asset_id is not null and side_asset_id is null;

-- The worker picks one eligible saved piece at a time, including pieces saved after opt-in.
create function public.reserve_next_side_preview(p_daily integer, p_budget integer, p_cost integer)
returns jsonb language plpgsql set search_path = '' as $$
declare
  utc_day timestamptz := date_trunc('day', now(), 'UTC');
  job jsonb;
begin
  if coalesce(p_daily, 0) < 1 or coalesce(p_budget, 0) < 1 or coalesce(p_cost, 0) < 1 then
    raise exception 'Invalid side view limits';
  end if;
  -- Scans, flat lays and recaps reserve against this same budget under this lock.
  perform pg_advisory_xact_lock(915828);
  -- A hanger-only worker never calls claim_studio_job, which normally handles timeouts.
  update public.ai_jobs set status = 'failed', error = 'Side view interrupted. Try again.'
    where kind = 'side_preview' and status = 'running' and started_at < now() - interval '20 minutes';
  if (select coalesce(sum(reserved_cents), 0) from public.ai_jobs where created_at >= utc_day) + p_cost > p_budget then
    return null;
  end if;

  -- Claim here so an older scan worker can never pick this up as a queued scan.
  insert into public.ai_jobs(owner_id, request_key, kind, source_id, reserved_cents, status, started_at)
  select g.owner_id, gen_random_uuid(), 'side_preview', g.asset_id, p_cost, 'running', now()
  from public.garments g
  join public.profiles p on p.id = g.owner_id and p.side_views_enabled
  join public.assets a on a.owner_id = g.owner_id and a.id = g.asset_id and a.kind in ('garment','candidate')
  where not g.archived and g.asset_id is not null and g.side_asset_id is null
    and not exists (select from public.ai_jobs j where j.owner_id = g.owner_id and j.kind = 'side_preview'
      and j.source_id = g.asset_id and j.reviewed_at is null)
    and not exists (select from public.ai_jobs j where j.owner_id = g.owner_id and j.kind = 'side_preview'
      and j.status in ('queued','running'))
    and (select count(*) from public.ai_jobs j where j.owner_id = g.owner_id and j.kind = 'side_preview'
      and j.created_at >= utc_day) < p_daily
  order by a.created_at, g.id
  limit 1
  returning jsonb_build_object('id', id, 'owner_id', owner_id, 'source_id', source_id) into job;
  return job;
end $$;

create function public.can_process_side_preview(p_job uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from public.ai_jobs j
    join public.profiles p on p.id = j.owner_id and p.side_views_enabled
    join public.garments g on g.owner_id = j.owner_id and g.asset_id = j.source_id
    join public.assets a on a.owner_id = j.owner_id and a.id = j.source_id
    where j.id = p_job and j.kind = 'side_preview' and j.status = 'running'
      and not g.archived and g.side_asset_id is null and a.kind in ('garment','candidate')
  )
$$;

create function public.finish_side_preview(p_job uuid, p_asset uuid)
returns boolean language plpgsql set search_path = '' as $$
declare
  job public.ai_jobs;
begin
  select * into job from public.ai_jobs
    where id = p_job and kind = 'side_preview' and status = 'running' for update;
  if not found then return false; end if;
  -- Preferences and the front image can change while the image provider is working.
  perform from public.profiles where id = job.owner_id for share;
  update public.garments set side_asset_id = p_asset
    where owner_id = job.owner_id and asset_id = job.source_id and not archived and side_asset_id is null
      and public.can_process_side_preview(p_job)
      and exists (select from public.assets where owner_id = job.owner_id and id = p_asset
        and kind = 'garment_side' and object_path = job.owner_id || '/garment_side/' || p_job || '.webp');
  if not found then
    update public.ai_jobs set status = 'failed', error = 'Could not attach this side view.' where id = p_job;
    return false;
  end if;
  update public.ai_jobs set status = 'ready', side_has_file = false where id = p_job;
  return true;
end $$;

create function public.side_preview_status(p_owner uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'enabled', p.side_views_enabled, 'seen', p.side_views_seen_at is not null,
    'total', count(g.id), 'ready', count(g.side_asset_id),
    'failed', coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'name', g.name) order by g.name, g.id)
      filter (where j.id is not null), '[]'::jsonb)
  )
  from public.profiles p
  left join (public.garments g join public.assets a
    on a.owner_id = g.owner_id and a.id = g.asset_id and a.kind in ('garment','candidate'))
    on g.owner_id = p.id and not g.archived
  left join public.ai_jobs j on j.owner_id = p.id and j.source_id = g.asset_id
    and j.kind = 'side_preview' and j.status = 'failed' and j.reviewed_at is null and g.side_asset_id is null
  where p.id = p_owner
  group by p.id
$$;

create function public.retry_side_preview(p_owner uuid, p_job uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.ai_jobs j set reviewed_at = coalesce(j.reviewed_at, now())
    where j.owner_id = p_owner and j.id = p_job and j.kind = 'side_preview' and j.status = 'failed'
      and exists (select from public.profiles p where p.id = p_owner and p.side_views_enabled)
      and exists (select from public.garments g where g.owner_id = p_owner
        and g.asset_id = j.source_id and not g.archived and g.side_asset_id is null);
  return found;
end $$;

revoke all on function public.reserve_next_side_preview(integer, integer, integer),
  public.can_process_side_preview(uuid), public.finish_side_preview(uuid, uuid),
  public.side_preview_status(uuid), public.retry_side_preview(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.reserve_next_side_preview(integer, integer, integer),
  public.can_process_side_preview(uuid), public.finish_side_preview(uuid, uuid),
  public.side_preview_status(uuid), public.retry_side_preview(uuid, uuid)
  to service_role;

commit;
