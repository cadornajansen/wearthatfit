begin;

alter table public.profiles
  add column setup_complete boolean not null default false;

-- Earlier versions seeded both fields with the same account-derived handle.
update public.profiles
set setup_complete = true
where handle <> 'wear_' || left(replace(id::text, '-', ''), 24)
   or display_name <> handle or bio <> '' or avatar_id is not null;

commit;
