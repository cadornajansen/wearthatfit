-- Run against a disposable migrated database. Fixture writes are rolled back.
begin;

do $$
declare
  newcomer uuid := gen_random_uuid();
  existing_owner uuid := gen_random_uuid();
  first_piece uuid;
  samples jsonb;
begin
  insert into auth.users(id) values (newcomer), (existing_owner);
  insert into public.profiles(id, handle, display_name) values
    (existing_owner, 'qa_existing_wardrobe', 'Existing');
  insert into public.profiles(id, handle, display_name, wardrobe_onboarding_pending) values
    (newcomer, 'qa_new_wardrobe', 'New', true);
  assert not (select wardrobe_onboarding_pending from public.profiles where id = existing_owner);
  assert not exists (select from public.garments where owner_id = newcomer);

  select jsonb_agg(jsonb_build_object('catalog_key', 'sample-' || n, 'name', 'Piece ' || n,
    'slot', case when n <= 3 then 'top' else 'pants' end, 'style', 'Streetwear'))
    into samples from generate_series(1, 6) as n;

  begin
    perform public.start_wardrobe(newcomer, samples || '[{"catalog_key":"broken","name":"Bad","slot":"invalid","style":"Formal"}]'::jsonb);
    raise exception 'Invalid sample import succeeded';
  exception when check_violation then null;
  end;
  assert (select wardrobe_onboarding_pending from public.profiles where id = newcomer);
  assert not exists (select from public.garments where owner_id = newcomer);

  -- Skip or start an upload, then import later from the empty wardrobe.
  perform public.start_wardrobe(newcomer, '[]');
  assert not (select wardrobe_onboarding_pending from public.profiles where id = newcomer);
  assert not exists (select from public.garments where owner_id = newcomer);
  perform public.start_wardrobe(newcomer, samples);
  select id into strict first_piece from public.garments where owner_id = newcomer and catalog_key = 'sample-1';
  update public.garments set name = 'My favorite', favorite = true where id = first_piece;
  update public.garments set archived = true where owner_id = newcomer and catalog_key = 'sample-2';
  perform public.start_wardrobe(newcomer, samples);
  assert (select count(*) from public.garments where owner_id = newcomer) = 6;
  assert exists (select from public.garments where id = first_piece and favorite and name = 'My favorite');
  assert exists (select from public.garments where owner_id = newcomer and catalog_key = 'sample-2' and archived);
  assert not exists (select from public.garments where owner_id = existing_owner);
  assert has_function_privilege('service_role', 'public.start_wardrobe(uuid,jsonb)', 'execute');
  assert not has_function_privilege('authenticated', 'public.start_wardrobe(uuid,jsonb)', 'execute');
  assert not has_function_privilege('anon', 'public.start_wardrobe(uuid,jsonb)', 'execute');
end;
$$;

rollback;
