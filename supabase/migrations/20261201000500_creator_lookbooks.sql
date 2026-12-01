begin;

create table public.lookbooks (
  id uuid primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 80),
  published boolean not null default false,
  updated_at timestamptz not null default now()
);
create index lookbooks_owner_updated on public.lookbooks(owner_id, updated_at desc);
create table public.lookbook_posts (
  lookbook_id uuid not null references public.lookbooks(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  position integer not null check(position > 0),
  primary key(lookbook_id, post_id),
  unique(lookbook_id, position)
);
create index lookbook_posts_post on public.lookbook_posts(post_id);
create index bookmarks_post on public.bookmarks(post_id);
create index posts_live_parent on public.posts(parent_post_id) where parent_post_id is not null and withdrawn_at is null;

alter table public.lookbooks enable row level security;
alter table public.lookbook_posts enable row level security;
revoke all on public.lookbooks, public.lookbook_posts from public, anon, authenticated;
grant all on public.lookbooks, public.lookbook_posts to service_role;
grant select on public.lookbooks, public.lookbook_posts to anon, authenticated;
create policy published_lookbook_read on public.lookbooks for select using (published);
create policy published_lookbook_post_read on public.lookbook_posts for select using (
  exists(select from public.lookbooks b where b.id = lookbook_id and b.published)
  and exists(select from public.posts p where p.id = post_id and p.withdrawn_at is null)
);

create function public.publish_lookbook(p_owner uuid, p_book uuid, p_title text, p_posts uuid[])
returns void language plpgsql set search_path = '' as $$
begin
  if (public.studio_plan(p_owner)->>'tier') is distinct from 'influencer' then
    raise exception using errcode='42501', message='Publishing lookbooks requires Influencer.';
  end if;
  if p_title is null or length(trim(p_title)) not between 1 and 80
     or coalesce(cardinality(p_posts),0) not between 1 and 100 then
    raise exception using errcode='22023', message='Add a title and choose 1 to 100 published looks.';
  end if;
  if (select count(*) from public.posts where id=any(p_posts) and author_id=p_owner and withdrawn_at is null) <> cardinality(p_posts) then
    raise exception using errcode='22023', message='Choose different looks that are still published on your profile.';
  end if;
  insert into public.lookbooks as b(id, owner_id, title, published)
  values(p_book, p_owner, trim(p_title), true)
  on conflict(id) do update set title=excluded.title, published=true, updated_at=now()
    where b.owner_id=p_owner;
  if not found then
    raise exception using errcode='42501', message='This lookbook is unavailable.';
  end if;
  delete from public.lookbook_posts where lookbook_id=p_book;
  insert into public.lookbook_posts(lookbook_id,post_id,position)
    select p_book, id, n from unnest(p_posts) with ordinality as ordered(id,n);
end $$;

create function public.creator_post_insights(p_owner uuid)
returns table (post_id uuid, saves bigint, remixes bigint)
language sql stable set search_path='' as $$
  select p.id,
    (select count(*) from public.bookmarks b where b.post_id=p.id and b.owner_id<>p_owner),
    (select count(*) from public.posts r where r.parent_post_id=p.id and r.withdrawn_at is null and r.author_id<>p_owner)
  from public.posts p
  where p.author_id=p_owner and p.withdrawn_at is null and public.studio_plan(p_owner)->>'tier'='influencer'
$$;

revoke all on function public.publish_lookbook(uuid,uuid,text,uuid[]), public.creator_post_insights(uuid) from public,anon,authenticated;
grant execute on function public.publish_lookbook(uuid,uuid,text,uuid[]), public.creator_post_insights(uuid) to service_role;
commit;
