begin;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,32}$'),
  display_name text not null check (length(display_name) between 1 and 60),
  bio text not null default '' check (length(bio) <= 240)
);
create table public.assets (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('garment','source','candidate','generated','cover','thumbnail','avatar')),
  object_path text not null unique, byte_size integer not null check (byte_size > 0),
  mime_type text not null default 'image/webp' check (mime_type = 'image/webp'),
  created_at timestamptz not null default now(), unique(owner_id,id)
);
alter table public.profiles add column avatar_id uuid references public.assets on delete set null;
create table public.garments (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles on delete cascade,
  asset_id uuid, catalog_key text, name text not null check (length(trim(name)) between 1 and 60),
  slot text not null check(slot in ('top','pants')), style text not null check(style in ('Streetwear','Formal')),
  check(num_nonnulls(asset_id,catalog_key)=1), unique(owner_id,catalog_key), unique(owner_id,asset_id),
  unique(owner_id,id,slot), foreign key(owner_id,asset_id) references public.assets(owner_id,id)
);
create table public.outfits (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles on delete cascade,
  pairing text not null, remixed_from_post_id uuid, title text not null, archived boolean not null default false,
  created_at timestamptz not null default now(), unique nulls not distinct(owner_id,pairing,remixed_from_post_id),
  unique(owner_id,id)
);
create table public.outfit_items (
  owner_id uuid not null, outfit_id uuid not null, garment_id uuid not null, slot text not null,
  primary key(outfit_id,slot), foreign key(owner_id,outfit_id) references public.outfits(owner_id,id) on delete cascade,
  foreign key(owner_id,garment_id,slot) references public.garments(owner_id,id,slot)
);
create table public.moods (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles on delete cascade,
  reference_outfit_id uuid not null, title text not null, palette text not null, silhouette text not null, styling_notes text not null,
  foreign key(owner_id,reference_outfit_id) references public.outfits(owner_id,id), unique(owner_id,id)
);
create table public.posts (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles on delete cascade,
  request_key uuid not null, outfit_id uuid, mood_id uuid, cover_asset_id uuid not null, thumbnail_id uuid not null,
  caption text not null check(length(caption)<=600), published_snapshot jsonb not null,
  parent_post_id uuid references public.posts on delete set null, published_at timestamptz not null default now(),
  withdrawn_at timestamptz, check(num_nonnulls(outfit_id,mood_id)=1), unique(author_id,request_key),
  foreign key(author_id,outfit_id) references public.outfits(owner_id,id),
  foreign key(author_id,mood_id) references public.moods(owner_id,id),
  foreign key(author_id,cover_asset_id) references public.assets(owner_id,id),
  foreign key(author_id,thumbnail_id) references public.assets(owner_id,id)
);
alter table public.outfits add foreign key(remixed_from_post_id) references public.posts on delete set null;
create index posts_feed on public.posts(published_at desc) where withdrawn_at is null;
create table public.bookmarks (
  owner_id uuid references public.profiles on delete cascade, post_id uuid references public.posts on delete cascade,
  primary key(owner_id,post_id)
);
create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles on delete cascade,
  request_key uuid not null, kind text not null check(kind in ('extract','outfit_image')),
  source_id uuid, outfit_id uuid, status text not null default 'queued' check(status in ('queued','running','ready','failed')),
  results jsonb not null default '[]', error text, reserved_cents integer not null check(reserved_cents>0),
  created_at timestamptz not null default now(), started_at timestamptz, reviewed_at timestamptz, unique(owner_id,request_key),
  check((kind='extract' and source_id is not null and outfit_id is null) or
        (kind='outfit_image' and source_id is null and outfit_id is not null)),
  foreign key(owner_id,source_id) references public.assets(owner_id,id),
  foreign key(owner_id,outfit_id) references public.outfits(owner_id,id)
);
create index ai_jobs_queue on public.ai_jobs(created_at) where status='queued';

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('studio','studio',false,8388608,array['image/webp']);

-- Clients read their own rows. Mutations go through verified Next.js handlers.
do $$
declare t text;
begin
  foreach t in array array['profiles','assets','garments','outfits','outfit_items','moods','posts','bookmarks','ai_jobs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    if t not in ('profiles','posts') then
      execute format('grant select on public.%I to authenticated',t);
      execute format('create policy owner_read on public.%I for select to authenticated using(owner_id=(select auth.uid()))',t);
    end if;
  end loop;
end $$;
grant select on public.profiles to anon, authenticated;
create policy profile_read on public.profiles for select using(true);
grant select(id,author_id,cover_asset_id,thumbnail_id,caption,published_snapshot,parent_post_id,published_at,withdrawn_at) on public.posts to anon, authenticated;
create policy published_read on public.posts for select using(withdrawn_at is null);

create function public.save_pair(p_owner uuid,p_top uuid,p_pants uuid,p_parent uuid default null)
returns uuid language plpgsql set search_path='' as $$
declare saved uuid; label text;
begin
  if p_parent is not null and not exists(select from public.posts where id=p_parent and withdrawn_at is null)
  then raise exception 'Reference is unavailable'; end if;
  select t.name || ' + ' || b.name into strict label from public.garments t, public.garments b
    where t.id=p_top and b.id=p_pants and t.owner_id=p_owner and b.owner_id=p_owner and t.slot='top' and b.slot='pants';
  insert into public.outfits(owner_id,pairing,title,remixed_from_post_id) values(p_owner,p_top::text||'/'||p_pants::text,label,p_parent)
    on conflict(owner_id,pairing,remixed_from_post_id) do update set archived=false returning id into saved;
  insert into public.outfit_items values(p_owner,saved,p_top,'top'),(p_owner,saved,p_pants,'pants') on conflict do nothing;
  return saved;
end $$;

create function public.enqueue_studio_job(p_owner uuid,p_key uuid,p_kind text,p_input uuid,p_daily integer,p_budget integer,p_cost integer)
returns uuid language plpgsql set search_path='' as $$
declare existing public.ai_jobs; since_day timestamptz := date_trunc('day',now(),'UTC');
begin
  perform pg_advisory_xact_lock(915828);
  select * into existing from public.ai_jobs where owner_id=p_owner and request_key=p_key;
  if found then
    if existing.kind<>p_kind or coalesce(existing.source_id,existing.outfit_id)<>p_input then raise exception 'Request changed'; end if;
    return existing.id;
  end if;
  if p_kind='extract' and not exists(select from public.assets where id=p_input and owner_id=p_owner and kind='source')
    then raise exception 'Invalid source'; end if;
  if p_kind='outfit_image' and not exists(select from public.outfits where id=p_input and owner_id=p_owner and not archived)
    then raise exception 'Invalid outfit'; end if;
  if (select count(*) from public.ai_jobs where owner_id=p_owner and created_at>=since_day)>=p_daily or
     (select coalesce(sum(reserved_cents),0) from public.ai_jobs where created_at>=since_day)+p_cost>p_budget
    then raise exception 'Daily AI limit reached'; end if;
  insert into public.ai_jobs(owner_id,request_key,kind,source_id,outfit_id,reserved_cents) values
    (p_owner,p_key,p_kind,case when p_kind='extract' then p_input end,case when p_kind='outfit_image' then p_input end,p_cost)
    returning id into existing.id;
  return existing.id;
end $$;
create function public.claim_studio_job() returns setof public.ai_jobs language plpgsql set search_path='' as $$
begin
  -- Never replay a potentially billed request after a lost worker.
  update public.ai_jobs set status='failed',error='Processing was interrupted. Start a new request to try again.'
    where status='running' and started_at < now()-interval '20 minutes';
  return query update public.ai_jobs set status='running',started_at=now() where id=(
    select id from public.ai_jobs where status='queued' order by created_at for update skip locked limit 1
  ) returning *;
end $$;
create function public.accept_extraction(p_owner uuid,p_job uuid,p_pieces jsonb) returns void language plpgsql set search_path='' as $$
declare job public.ai_jobs; piece jsonb;
begin
  select * into strict job from public.ai_jobs where id=p_job and owner_id=p_owner and kind='extract' and status='ready' for update;
  if job.reviewed_at is not null then return; end if;
  for piece in select * from jsonb_array_elements(p_pieces) loop
    if not exists(select from jsonb_array_elements(job.results) r where r->>'assetId'=piece->>'assetId')
      then raise exception 'Invalid candidate'; end if;
    insert into public.garments(owner_id,asset_id,name,slot,style)
      values(p_owner,(piece->>'assetId')::uuid,piece->>'name',piece->>'slot',piece->>'style') on conflict(owner_id,asset_id) do nothing;
  end loop;
  update public.ai_jobs set reviewed_at=now() where id=p_job;
end $$;
create function public.publish_studio_post(p_owner uuid,p_key uuid,p_outfit uuid,p_cover uuid,p_thumb uuid,p_caption text,p_mood jsonb)
returns uuid language plpgsql set search_path='' as $$
declare fit public.outfits; mood uuid; published uuid; snapshot jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,2));
  select id into published from public.posts where author_id=p_owner and request_key=p_key;
  if found then return published; end if;
  select * into strict fit from public.outfits where id=p_outfit and owner_id=p_owner and not archived;
  select jsonb_build_object('title',fit.title,'pieces',jsonb_agg(jsonb_build_object('slot',g.slot,'name',g.name,'style',g.style) order by g.slot desc))
    into snapshot from public.outfit_items i join public.garments g on g.id=i.garment_id where i.outfit_id=p_outfit;
  if p_mood is not null then
    insert into public.moods(owner_id,reference_outfit_id,title,palette,silhouette,styling_notes)
      values(p_owner,p_outfit,p_mood->>'title',p_mood->>'palette',p_mood->>'silhouette',p_mood->>'stylingNotes') returning id into mood;
    snapshot:=snapshot || p_mood;
  end if;
  insert into public.posts(author_id,request_key,outfit_id,mood_id,cover_asset_id,thumbnail_id,caption,published_snapshot,parent_post_id)
    values(p_owner,p_key,case when mood is null then p_outfit end,mood,p_cover,p_thumb,p_caption,snapshot,fit.remixed_from_post_id)
    returning id into published;
  return published;
end $$;
do $$
declare fn regprocedure;
begin
  for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and
    proname in ('save_pair','enqueue_studio_job','claim_studio_job','accept_extraction','publish_studio_post') loop
    execute format('revoke all on function %s from public, anon, authenticated',fn);
    execute format('grant execute on function %s to service_role',fn);
  end loop;
end $$;
commit;
