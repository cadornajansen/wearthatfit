begin;

-- Preserve the original RPC signature for previously opened Wardrobe clients.
create or replace function public.accept_extraction(p_owner uuid,p_job uuid,p_pieces jsonb)
returns void language plpgsql set search_path='' as $$
declare job public.ai_jobs; piece jsonb;
begin
  select * into strict job from public.ai_jobs
    where id=p_job and owner_id=p_owner and kind='extract' and status='ready' for update;
  if jsonb_typeof(p_pieces) is distinct from 'array' or jsonb_array_length(p_pieces)>2
    then raise exception 'Invalid selection'; end if;
  if (select count(distinct r->>'slot') from jsonb_array_elements(p_pieces) r) <> jsonb_array_length(p_pieces)
    then raise exception 'Repeated garment category'; end if;
  for piece in select * from jsonb_array_elements(p_pieces) loop
    if not exists (
      select from jsonb_array_elements(job.results) r join public.assets a on a.id=(r->>'assetId')::uuid
      where r->>'scanVersion'='1' and r->>'assetId'=piece->>'assetId' and r->>'slot'=piece->>'slot'
        and a.owner_id=p_owner and a.kind='candidate'
    ) then raise exception 'Scan this photo again before saving'; end if;
  end loop;
  if job.reviewed_at is not null then
    if exists(select r->>'assetId' from jsonb_array_elements(job.results) r where r->>'accepted'='true'
        except select p->>'assetId' from jsonb_array_elements(p_pieces) p)
      or exists(select p->>'assetId' from jsonb_array_elements(p_pieces) p
        except select r->>'assetId' from jsonb_array_elements(job.results) r where r->>'accepted'='true')
      then raise exception 'This scan has already been reviewed'; end if;
    return;
  end if;
  for piece in select * from jsonb_array_elements(p_pieces) loop
    insert into public.garments(owner_id,asset_id,name,slot,style)
      values(p_owner,(piece->>'assetId')::uuid,trim(piece->>'name'),piece->>'slot',piece->>'style')
      on conflict(owner_id,asset_id) do update set archived=false;
  end loop;
  update public.ai_jobs set reviewed_at=now(), results=coalesce((
    select jsonb_agg(r || jsonb_build_object('accepted',exists(
      select from jsonb_array_elements(p_pieces) p where p->>'assetId'=r->>'assetId'
    ))) from jsonb_array_elements(job.results) r
  ),'[]'::jsonb) where id=p_job;
end $$;
commit;
