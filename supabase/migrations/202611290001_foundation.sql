-- Apply to a Supabase project. Membership provisioning is an administrative operation in Phase 1.
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  time_zone text not null default 'Asia/Seoul',
  portions integer not null default 4 check (portions between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.household_members (
  household_id uuid references public.households on delete cascade,
  user_id uuid references public.users on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id,user_id)
);
create index household_members_user on public.household_members(user_id);
create function public.is_household_member(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.household_members where household_id=target and user_id=(select auth.uid())) $$;
revoke all on function public.is_household_member(uuid) from public;
grant execute on function public.is_household_member(uuid) to authenticated;

create table public.recipes (
  household_id uuid references public.households on delete cascade,
  id uuid not null default gen_random_uuid(),
  details jsonb not null,
  name text generated always as (details->>'name') stored not null check (length(trim(name))>0),
  main text generated always as (details->>'main') stored not null check (length(trim(main))>0),
  side text generated always as (details->>'side') stored not null check (length(trim(side))>0),
  source text not null check (source in ('sample','manual','json','text','ai')),
  status text not null default 'review' check (status in ('review','structural','cooked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id,id),
  check (jsonb_typeof(details)='object')
);
create unique index recipes_household_name on public.recipes(household_id, lower(trim(name)));
create unique index recipes_household_components on public.recipes(household_id, lower(trim(main)), lower(trim(side)));
create table public.recipe_versions (
  household_id uuid not null,
  recipe_id uuid not null,
  version int not null check (version>0),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object'),
  created_at timestamptz not null default now(),
  primary key (household_id,recipe_id,version),
  foreign key (household_id,recipe_id) references public.recipes on delete cascade
);
create table public.daily_recommendations (
  household_id uuid references public.households on delete cascade,
  meal_date date,
  selected_recipe_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id,meal_date),
  foreign key (household_id,selected_recipe_id) references public.recipes on delete set null (selected_recipe_id)
);
create table public.recommendation_items (
  household_id uuid not null,
  meal_date date not null,
  recipe_id uuid not null,
  position smallint not null check (position between 1 and 3),
  reason text,
  created_at timestamptz not null default now(),
  primary key (household_id,meal_date,position),
  unique (household_id,meal_date,recipe_id),
  foreign key (household_id,meal_date) references public.daily_recommendations on delete cascade,
  foreign key (household_id,recipe_id) references public.recipes on delete cascade
);
create table public.favorites (
  household_id uuid not null,
  recipe_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (household_id,user_id,recipe_id),
  foreign key (household_id,recipe_id) references public.recipes on delete cascade,
  foreign key (household_id,user_id) references public.household_members on delete cascade
);
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;
do $$
declare table_name text;
begin
  foreach table_name in array array['users','households','household_members','recipes','daily_recommendations'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',table_name);
  end loop;
  foreach table_name in array array['users','households','household_members','recipes','recipe_versions','daily_recommendations','recommendation_items','favorites'] loop
    execute format('alter table public.%I enable row level security',table_name);
  end loop;
  foreach table_name in array array['recipes','daily_recommendations','recommendation_items'] loop
    execute format('create policy household_access on public.%I to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id))',table_name);
  end loop;
end $$;
create policy my_profile on public.users for select to authenticated using (id=(select auth.uid()));
create policy my_households on public.households for select to authenticated using (public.is_household_member(id));
create policy my_membership on public.household_members for select to authenticated using (public.is_household_member(household_id));
create policy read_versions on public.recipe_versions for select to authenticated using (public.is_household_member(household_id));
create policy my_favorites on public.favorites to authenticated
using (user_id=(select auth.uid()) and public.is_household_member(household_id))
with check (user_id=(select auth.uid()) and public.is_household_member(household_id));
