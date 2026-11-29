alter table public.households add column sync_revision bigint not null default 0;

create function public.ensure_recipe_household() returns uuid
language plpgsql security definer set search_path = ''
as $$
declare member_id uuid := auth.uid(); target uuid;
begin
  if member_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(member_id::text,0));
  select household_id into target from public.household_members
    where user_id=member_id order by created_at,household_id limit 1;
  if target is null then
    insert into public.users(id,display_name) values (member_id,'가족 구성원') on conflict (id) do nothing;
    insert into public.households(name) values ('우리 가족') returning id into target;
    insert into public.household_members(household_id,user_id,role) values (target,member_id,'owner');
  end if;
  return target;
end $$;

create function public.read_recipe_state(target uuid) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('revision', h.sync_revision, 'data', jsonb_build_object(
    'recipes', coalesce((select jsonb_agg(r.details order by r.created_at,r.id) from public.recipes r where r.household_id=h.id),'[]'::jsonb),
    'favorites', coalesce((select jsonb_agg(f.recipe_id order by f.created_at,f.recipe_id) from public.favorites f where f.household_id=h.id and f.user_id=auth.uid()),'[]'::jsonb),
    'days', coalesce((select jsonb_object_agg(d.meal_date,jsonb_strip_nulls(jsonb_build_object(
      'ids',coalesce((select jsonb_agg(i.recipe_id order by i.position) from public.recommendation_items i where i.household_id=h.id and i.meal_date=d.meal_date),'[]'::jsonb),
      'selected',d.selected_recipe_id))) from public.daily_recommendations d where d.household_id=h.id),'{}'::jsonb)
  )) from public.households h where h.id=target;
$$;

create function public.write_recipe_state(target uuid, expected_revision bigint, payload jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare revision bigint; item record; member_id uuid := auth.uid();
begin
  if member_id is null or not public.is_household_member(target) then
    raise exception 'Household access denied' using errcode='42501';
  end if;
  if jsonb_typeof(payload->'recipes') is distinct from 'array' or
     jsonb_typeof(payload->'favorites') is distinct from 'array' or
     jsonb_typeof(payload->'days') is distinct from 'object' or pg_column_size(payload)>2500000 then
    raise exception 'Invalid recipe data' using errcode='22023';
  end if;
  update public.households set sync_revision=sync_revision+1
    where id=target and sync_revision=expected_revision returning sync_revision into revision;
  if revision is null then raise exception 'Recipe data changed' using errcode='40001'; end if;

  delete from public.recipes r where r.household_id=target and not exists
    (select 1 from jsonb_array_elements(payload->'recipes') entry where (entry->>'id')::uuid=r.id);
  insert into public.recipes(household_id,id,details,source,status,created_at,updated_at)
    select target,(entry->>'id')::uuid,entry,entry->>'source',entry->>'status',(entry->>'created')::timestamptz,(entry->>'updated')::timestamptz
      from jsonb_array_elements(payload->'recipes') entry
    on conflict (household_id,id) do update set details=excluded.details,source=excluded.source,status=excluded.status
    where public.recipes.details is distinct from excluded.details;

  delete from public.favorites where household_id=target and user_id=member_id;
  insert into public.favorites(household_id,recipe_id,user_id)
    select target,entry::uuid,member_id from jsonb_array_elements_text(payload->'favorites') entry;

  delete from public.daily_recommendations d where d.household_id=target and not (payload->'days' ? d.meal_date::text);
  for item in select key,value from jsonb_each(payload->'days') loop
    insert into public.daily_recommendations(household_id,meal_date,selected_recipe_id)
      values (target,item.key::date,(item.value->>'selected')::uuid)
      on conflict (household_id,meal_date) do update set selected_recipe_id=excluded.selected_recipe_id
      where public.daily_recommendations.selected_recipe_id is distinct from excluded.selected_recipe_id;
    delete from public.recommendation_items where household_id=target and meal_date=item.key::date;
    insert into public.recommendation_items(household_id,meal_date,recipe_id,position)
      select target,item.key::date,entry::uuid,position from jsonb_array_elements_text(item.value->'ids') with ordinality rows(entry,position);
  end loop;
  return revision;
end $$;

revoke all on function public.ensure_recipe_household(),public.read_recipe_state(uuid),public.write_recipe_state(uuid,bigint,jsonb) from public,anon;
grant execute on function public.ensure_recipe_household(),public.read_recipe_state(uuid),public.write_recipe_state(uuid,bigint,jsonb) to authenticated;

-- All browser writes go through the revision-checked RPC.
revoke insert,update,delete on public.recipes,public.daily_recommendations,public.recommendation_items,public.favorites from authenticated,anon;
grant select on public.households,public.recipes,public.daily_recommendations,public.recommendation_items,public.favorites to authenticated;
