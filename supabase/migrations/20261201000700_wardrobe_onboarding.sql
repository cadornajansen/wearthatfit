begin;

-- Only profiles created by the new onboarding flow opt in.
alter table public.profiles
  add column wardrobe_onboarding_pending boolean not null default false;

create function public.start_wardrobe(p_owner uuid, p_samples jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.profiles set wardrobe_onboarding_pending = false where id = p_owner;
  if not found then
    raise no_data_found;
  end if;

  insert into public.garments(owner_id, catalog_key, name, slot, style)
  select p_owner, piece.catalog_key, piece.name, piece.slot, piece.style
  from jsonb_to_recordset(p_samples) as piece(catalog_key text, name text, slot text, style text)
  on conflict (owner_id, catalog_key) do nothing;
end;
$$;

revoke all on function public.start_wardrobe(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.start_wardrobe(uuid, jsonb) to service_role;

commit;
