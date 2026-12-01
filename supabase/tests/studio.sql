-- Run against a disposable migrated database. Fixture writes are rolled back.
begin;
do $$
declare
  alex uuid := gen_random_uuid(); sam uuid := gen_random_uuid();
  top_id uuid; pants_id uuid; other_top uuid; fit uuid; cover uuid; thumb uuid; published uuid;
  source uuid; candidate uuid; job uuid; claimed public.ai_jobs; request_id uuid:=gen_random_uuid();
begin
  insert into auth.users(id) values(alex),(sam);
  insert into public.profiles(id,handle,display_name) values(alex,'qa_alex','Alex'),(sam,'qa_sam','Sam');
  insert into public.garments(owner_id,catalog_key,name,slot,style) values(alex,'tee','Tee','top','Formal') returning id into top_id;
  insert into public.garments(owner_id,catalog_key,name,slot,style) values(alex,'jeans','Jeans','pants','Formal') returning id into pants_id;
  insert into public.garments(owner_id,catalog_key,name,slot,style) values(sam,'tee','Tee','top','Formal') returning id into other_top;
  fit := public.save_pair(alex,top_id,pants_id);
  assert public.save_pair(alex,top_id,pants_id)=fit;
  begin
    perform public.save_pair(alex,other_top,pants_id);
    raise exception 'Foreign garment accepted';
  exception when no_data_found then null; end;
  insert into public.assets(owner_id,kind,object_path,byte_size) values(alex,'cover','qa/cover',10) returning id into cover;
  insert into public.assets(owner_id,kind,object_path,byte_size) values(alex,'thumbnail','qa/thumb',10) returning id into thumb;
  insert into public.assets(owner_id,kind,object_path,byte_size) values(alex,'source','qa/source',10) returning id into source;
  insert into public.assets(owner_id,kind,object_path,byte_size) values(alex,'candidate','qa/candidate',10) returning id into candidate;
  job:=public.enqueue_studio_job(alex,request_id,'extract',source,1,100,75);
  assert public.enqueue_studio_job(alex,request_id,'extract',source,1,100,75)=job;
  begin
    perform public.enqueue_studio_job(alex,gen_random_uuid(),'extract',source,1,100,75);
    raise exception 'Exceeded allowance';
  exception when raise_exception then if sqlerrm <> 'Daily AI limit reached' then raise; end if; end;
  select * into strict claimed from public.claim_studio_job(); assert claimed.id=job and claimed.status='running';
  update public.ai_jobs set status='ready',results=jsonb_build_array(jsonb_build_object('assetId',candidate,'slot','top','scanVersion',1)) where id=job;
  begin
    perform public.accept_extraction(alex,job,jsonb_build_array(jsonb_build_object('assetId',source,'name','Raw photo','slot','top','style','Formal')));
    raise exception 'Accepted original photo';
  exception when raise_exception then if sqlerrm <> 'Scan this photo again before saving' then raise; end if; end;
  begin
    perform public.accept_extraction(alex,job,jsonb_build_array(jsonb_build_object('assetId',candidate,'name','Wrong slot','slot','pants','style','Formal')));
    raise exception 'Changed slot';
  exception when raise_exception then if sqlerrm <> 'Scan this photo again before saving' then raise; end if; end;
  begin
    perform public.accept_extraction(sam,job,'[]');
    raise exception 'Reviewed foreign scan';
  exception when no_data_found then null; end;
  perform public.accept_extraction(alex,job,jsonb_build_array(jsonb_build_object('assetId',candidate,'name','Polo','slot','top','style','Formal')));
  perform public.accept_extraction(alex,job,jsonb_build_array(jsonb_build_object('assetId',candidate,'name','Polo','slot','top','style','Formal')));
  assert (select count(*) from public.garments where asset_id=candidate)=1;
  published:=public.publish_studio_post(alex,request_id,fit,cover,thumb,'A look','{"title":"Denim","palette":"Blue","silhouette":"Loose","stylingNotes":"Cuff the jeans"}');
  assert published=public.publish_studio_post(alex,request_id,fit,cover,thumb,'A look',null);
  insert into public.bookmarks values(sam,published);
  update public.outfits set title='Weekend',favorite=true where owner_id=alex and id=fit;
  update public.garments set favorite=true,name='Weekend tee' where owner_id=alex and id=top_id;
  update public.garments set name='Other' where owner_id=sam and id=top_id;
  assert not found;
  update public.garments set archived=true,favorite=false where owner_id=alex and id=top_id;
  assert exists(select from public.outfits where id=fit and title='Weekend' and favorite);
  assert exists(select from public.outfit_items i join public.garments g on g.id=i.garment_id where i.outfit_id=fit and g.archived and g.name='Weekend tee');
  assert exists(select from public.posts where id=published and withdrawn_at is null and published_snapshot->>'title'='Denim');
  begin
    perform public.save_pair(alex,top_id,pants_id);
    raise exception 'Archived garment accepted';
  exception when no_data_found then null; end;
  insert into public.garments(owner_id,catalog_key,name,slot,style) values(sam,'jeans','Pants','pants','Formal') returning id into pants_id;
  fit:=public.save_pair(sam,other_top,pants_id,published);
  assert exists(select from public.outfits where id=fit and remixed_from_post_id=published);
  assert not has_function_privilege('authenticated','public.claim_studio_job()','execute');
  assert not has_table_privilege('anon','public.garments','select');
  perform set_config('request.jwt.claim.sub',sam::text,true);
  set local role authenticated;
  assert not exists(select from public.garments where owner_id=alex);
  assert exists(select from public.outfits where id=fit);
  reset role;
  update public.posts set withdrawn_at=now() where id=published;
  set local role anon;
  assert not exists(select id from public.posts where id=published);
  reset role;
end $$;
rollback;
