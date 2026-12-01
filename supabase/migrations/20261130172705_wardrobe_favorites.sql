begin;
alter table public.garments
  add column favorite boolean not null default false,
  add column archived boolean not null default false;
alter table public.outfits add column favorite boolean not null default false;

create or replace function public.save_pair(p_owner uuid,p_top uuid,p_pants uuid,p_parent uuid default null)
returns uuid language plpgsql set search_path='' as $$
declare saved uuid; label text;
begin
  if p_parent is not null and not exists(select from public.posts where id=p_parent and withdrawn_at is null)
  then raise exception 'Reference is unavailable'; end if;
  select t.name || ' + ' || b.name into strict label from public.garments t, public.garments b
    where t.id=p_top and b.id=p_pants and t.owner_id=p_owner and b.owner_id=p_owner and t.slot='top' and b.slot='pants'
      and not t.archived and not b.archived for share of t,b;
  insert into public.outfits(owner_id,pairing,title,remixed_from_post_id) values(p_owner,p_top::text||'/'||p_pants::text,label,p_parent)
    on conflict(owner_id,pairing,remixed_from_post_id) do update set archived=false returning id into saved;
  insert into public.outfit_items values(p_owner,saved,p_top,'top'),(p_owner,saved,p_pants,'pants') on conflict do nothing;
  return saved;
end $$;

commit;
