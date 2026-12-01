-- Run on a disposable database after the billing and creator migrations.
begin;
do $$
declare
  creator uuid := gen_random_uuid(); reader uuid := gen_random_uuid(); person uuid;
  book uuid := gen_random_uuid(); root_post uuid; second_post uuid; remix uuid;
  outfit uuid; top_id uuid; pants_id uuid; cover uuid; thumb uuid;
begin
  insert into auth.users(id) values(creator),(reader);
  insert into public.profiles(id,handle,display_name) values(creator,'lookbook_a','A'),(reader,'lookbook_b','B');
  insert into public.pro_periods(order_id,owner_id,starts_at,ends_at,tier)
    values(gen_random_uuid(),creator,now()-interval '1 day',now()+interval '20 days','influencer');

  foreach person in array array[creator,reader] loop
    insert into public.garments(owner_id,catalog_key,name,slot,style) values(person,'top','Tee','top','Streetwear') returning id into top_id;
    insert into public.garments(owner_id,catalog_key,name,slot,style) values(person,'jeans','Jeans','pants','Streetwear') returning id into pants_id;
    insert into public.assets(owner_id,kind,object_path,byte_size) values(person,'cover',person::text||'/cover',10) returning id into cover;
    insert into public.assets(owner_id,kind,object_path,byte_size) values(person,'thumbnail',person::text||'/thumb',10) returning id into thumb;
    outfit := public.save_pair(person,top_id,pants_id,root_post);
    if person=creator then
      root_post:=public.publish_studio_post(creator,gen_random_uuid(),outfit,cover,thumb,'Denim',null);
      second_post:=public.publish_studio_post(creator,gen_random_uuid(),outfit,cover,thumb,'Weekend',null);
      perform public.publish_lookbook(creator,book,'Two ways to wear denim',array[second_post,root_post]);
    else
      insert into public.bookmarks(owner_id,post_id) values(reader,root_post),(creator,root_post);
      remix:=public.publish_studio_post(reader,gen_random_uuid(),outfit,cover,thumb,'My remix',null);
    end if;
  end loop;

  assert (select array_agg(post_id order by position) from public.lookbook_posts where lookbook_id=book)=array[second_post,root_post];
  perform public.publish_lookbook(creator,book,'Edited',array[root_post,second_post]);
  assert (select array_agg(post_id order by position) from public.lookbook_posts where lookbook_id=book)=array[root_post,second_post];
  assert (select saves=1 and remixes=1 from public.creator_post_insights(creator) where post_id=root_post);
  assert (select saves=0 and remixes=0 from public.creator_post_insights(creator) where post_id=second_post);
  assert not exists(select from public.creator_post_insights(reader));
  begin
    perform public.publish_lookbook(reader,gen_random_uuid(),'Free user',array[remix]);
    raise exception 'Free user published a lookbook';
  exception when insufficient_privilege then null; end;
  begin
    perform public.publish_lookbook(creator,book,'Foreign look',array[remix]);
    raise exception 'Creator included another account’s looks';
  exception when invalid_parameter_value then null; end;
  assert not has_function_privilege('authenticated','public.creator_post_insights(uuid)','execute');
  assert not has_function_privilege('anon','public.publish_lookbook(uuid,uuid,text,uuid[])','execute');
  set local role anon;
  assert (select count(*) from public.lookbooks where id=book)=1;
  assert (select count(*) from public.lookbook_posts where lookbook_id=book)=2;
  reset role;

  update public.posts set withdrawn_at=now() where id in (second_post,remix);
  assert (select remixes=0 from public.creator_post_insights(creator) where post_id=root_post);
  delete from public.bookmarks where owner_id=reader and post_id=root_post;
  assert (select saves=0 from public.creator_post_insights(creator) where post_id=root_post);
  update public.pro_periods set ends_at=now() where owner_id=creator;
  assert not exists(select from public.creator_post_insights(creator));
  set local role anon;
  assert exists(select from public.lookbooks where id=book);
  assert (select count(*) from public.lookbook_posts where lookbook_id=book)=1;
  assert not exists(select from public.lookbook_posts where post_id=second_post);
  reset role;

  update public.lookbooks set published=false where id=book and owner_id=reader;
  assert not found;
  update public.lookbooks set published=false where id=book and owner_id=creator;
  set local role anon;
  assert not exists(select from public.lookbooks where id=book);
  assert not exists(select from public.lookbook_posts where lookbook_id=book);
  reset role;
end $$;
rollback;
