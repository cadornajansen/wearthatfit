-- Run on a disposable migrated database without an active worker.
begin;
do $$
declare
  wearer uuid := gen_random_uuid();
  other_user uuid := gen_random_uuid();
  front uuid := gen_random_uuid();
  later_front uuid := gen_random_uuid();
  raw_photo uuid := gen_random_uuid();
  side_image uuid;
  other_image uuid;
  attempt uuid;
  retry uuid;
  claim jsonb;
  plan jsonb;
begin
  insert into auth.users(id) values (wearer), (other_user);
  set local role service_role;
  insert into public.profiles(id, handle, display_name) values
    (wearer, 'qa_side_views', 'Wardrobe'), (other_user, 'qa_other_side', 'Other');
  insert into public.assets(id, owner_id, kind, object_path, byte_size) values
    (front, wearer, 'candidate', 'qa/top', 1),
    (later_front, wearer, 'garment', 'qa/pants', 1),
    (raw_photo, wearer, 'source', 'qa/original', 1);
  insert into public.garments(owner_id, asset_id, name, slot, style) values
    (wearer, front, 'Olive shirt', 'top', 'Streetwear'),
    (wearer, raw_photo, 'Invalid source', 'top', 'Streetwear');
  insert into public.garments(owner_id, catalog_key, name, slot, style)
    values (wearer, 'sample', 'Sample', 'top', 'Formal');
  assert public.side_preview_status(wearer) =
    '{"seen":false,"enabled":false,"total":1,"ready":0,"failed":[]}'::jsonb;
  assert public.reserve_next_side_preview(5, 100, 10) is null;
  update public.profiles set side_views_seen_at = now() where id = wearer;
  assert public.reserve_next_side_preview(5, 100, 10) is null, 'Dismissal must not enable generation';
  update public.profiles set side_views_enabled = true where id = wearer;

  -- Reservations for other kinds also count against the shared spending limit.
  insert into public.ai_jobs(owner_id, request_key, kind, source_id, reserved_cents, status)
    values (wearer, gen_random_uuid(), 'extract', raw_photo, 5, 'failed');
  plan := public.studio_plan(wearer);
  assert public.reserve_next_side_preview(5, 14, 10) is null;
  claim := public.reserve_next_side_preview(5, 15, 10);
  attempt := (claim->>'id')::uuid;
  assert claim = jsonb_build_object('id', attempt, 'owner_id', wearer, 'source_id', front);
  assert exists (select from public.ai_jobs where id = attempt and status = 'running' and started_at is not null);
  assert not exists (select from public.claim_studio_job() where id = attempt);
  assert public.can_process_side_preview(attempt);
  assert public.studio_plan(wearer) = plan;

  -- Saving a new item qualifies it automatically, but only one can run per owner.
  insert into public.garments(owner_id, asset_id, name, slot, style)
    values (wearer, later_front, 'Black cargos', 'pants', 'Streetwear');
  assert public.reserve_next_side_preview(5, 100, 10) is null;
  insert into public.assets(owner_id, kind, object_path, byte_size)
    values (wearer, 'garment_side', wearer || '/garment_side/' || attempt || '.webp', 1)
    returning id into side_image;
  update public.ai_jobs set side_has_file = true where id = attempt;
  assert public.finish_side_preview(attempt, side_image);
  assert exists (select from public.ai_jobs where id = attempt and status = 'ready' and not side_has_file);
  assert not public.finish_side_preview(attempt, side_image);
  assert exists (select from public.garments where asset_id = front and side_asset_id = side_image);
  assert public.side_preview_status(wearer) =
    '{"seen":true,"enabled":true,"total":2,"ready":1,"failed":[]}'::jsonb;
  assert public.reserve_next_side_preview(1, 100, 10) is null;

  attempt := (public.reserve_next_side_preview(5, 100, 10)->>'id')::uuid;
  assert exists (select from public.ai_jobs where id = attempt and source_id = later_front and status = 'running');
  insert into public.assets(owner_id, kind, object_path, byte_size)
    values (other_user, 'garment_side', other_user || '/garment_side/' || attempt || '.webp', 1)
    returning id into other_image;
  assert not public.finish_side_preview(attempt, other_image);
  assert public.side_preview_status(wearer)->'failed' =
    jsonb_build_array(jsonb_build_object('id', attempt, 'name', 'Black cargos'));
  assert public.reserve_next_side_preview(5, 100, 10) is null, 'No silent paid retries';
  assert not public.retry_side_preview(other_user, attempt);
  assert public.retry_side_preview(wearer, attempt);
  assert public.retry_side_preview(wearer, attempt);
  assert public.reserve_next_side_preview(5, 34, 10) is null, 'Failed attempts still count';
  retry := (public.reserve_next_side_preview(5, 100, 10)->>'id')::uuid;
  assert retry <> attempt and public.can_process_side_preview(retry);
  update public.profiles set side_views_enabled = false where id = wearer;
  assert not public.can_process_side_preview(retry);
  insert into public.assets(owner_id, kind, object_path, byte_size)
    values (wearer, 'garment_side', wearer || '/garment_side/' || retry || '.webp', 1)
    returning id into side_image;
  update public.ai_jobs set side_has_file = true where id = retry;
  assert not public.finish_side_preview(retry, side_image);
  assert exists (select from public.ai_jobs where id = retry and status = 'failed' and side_has_file);
  assert not public.retry_side_preview(wearer, retry);
  assert exists (select from public.garments where asset_id = later_front and side_asset_id is null);
  update public.profiles set side_views_enabled = true where id = wearer;
  assert public.retry_side_preview(wearer, retry);
  update public.garments set archived = true where asset_id = later_front;
  assert public.reserve_next_side_preview(5, 100, 10) is null;
  update public.garments set archived = false where asset_id = later_front;
  retry := (public.reserve_next_side_preview(5, 100, 10)->>'id')::uuid;
  assert public.can_process_side_preview(retry);
  update public.ai_jobs set started_at = now() - interval '21 minutes' where id = retry;
  assert public.reserve_next_side_preview(5, 100, 10) is null, 'An interrupted job requires a retry';
  assert not public.can_process_side_preview(retry);
  assert public.studio_plan(wearer) = plan;
  reset role;

  assert not has_column_privilege('authenticated', 'public.profiles', 'side_views_enabled', 'select');
  assert not has_column_privilege('anon', 'public.profiles', 'side_views_seen_at', 'select');
  assert not has_function_privilege('authenticated', 'public.side_preview_status(uuid)', 'execute');
  assert not has_function_privilege('anon', 'public.reserve_next_side_preview(integer,integer,integer)', 'execute');
  assert not has_function_privilege('authenticated', 'public.finish_side_preview(uuid,uuid)', 'execute');
  assert not has_function_privilege('authenticated', 'public.retry_side_preview(uuid,uuid)', 'execute');
  perform set_config('request.jwt.claim.sub', other_user::text, true);
  set local role authenticated;
  assert not exists (select from public.assets where owner_id = wearer and kind = 'garment_side');
  assert not exists (select from public.garments where owner_id = wearer);
  reset role;
end $$;
rollback;
