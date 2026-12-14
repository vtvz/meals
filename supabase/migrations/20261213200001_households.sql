-- Households (families) and their members.
--
-- Every user owns exactly one household, created automatically.
-- Other users join it as guests via invites (see household_invites)
-- and keep their own household. Only the owner manages membership.

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  -- unique: a user owns exactly one household
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- The owner is a member too, so access checks only look at this table.
create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index household_members_user_id_idx on public.household_members (user_id);

-- ---------------------------------------------------------------------------
-- Access helpers (security definer, so policies can use them without
-- recursing into household_members' own RLS)
-- ---------------------------------------------------------------------------

create function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members
    where household_id = target_household_id
      and user_id = auth.uid()
  );
$$;

create function public.is_household_owner(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.households
    where id = target_household_id
      and owner_id = auth.uid()
  );
$$;

grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Own household for every user
-- ---------------------------------------------------------------------------

create function public.create_own_household(new_owner_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_household_id uuid;
begin
  insert into public.households (name, owner_id)
  values ('Моя семья', new_owner_id)
  returning id into new_household_id;

  insert into public.household_members (household_id, user_id)
  values (new_household_id, new_owner_id);

  return new_household_id;
end;
$$;

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.create_own_household(new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Users created before this migration.
select public.create_own_household(id)
from auth.users
where id not in (select owner_id from public.households);

-- ---------------------------------------------------------------------------
-- Grants and RLS policies
-- ---------------------------------------------------------------------------

-- households: members read; the owner renames. Created only by the trigger.
grant select, update (name) on public.households to authenticated;

create policy "Members read their households"
  on public.households for select to authenticated
  using (public.is_household_member(id));

create policy "Owner renames the household"
  on public.households for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- household_members: members read; the owner removes guests; a guest leaves.
-- Rows are added only by accept_invite().
grant select, delete on public.household_members to authenticated;

create policy "Members read members of their households"
  on public.household_members for select to authenticated
  using (public.is_household_member(household_id));

create policy "Owner removes guests, guests leave"
  on public.household_members for delete to authenticated
  using (
    (public.is_household_owner(household_id) and user_id <> auth.uid())
    or (user_id = auth.uid() and not public.is_household_owner(household_id))
  );

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Members of a household the current user belongs to, with emails.
create function public.household_members_list(target_household_id uuid)
returns table (user_id uuid, email text, is_owner boolean, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    household_members.user_id,
    users.email::text,
    households.owner_id = household_members.user_id,
    household_members.created_at
  from public.household_members
  join public.households on households.id = household_members.household_id
  join auth.users on users.id = household_members.user_id
  where household_members.household_id = target_household_id
    and public.is_household_member(target_household_id)
  order by households.owner_id = household_members.user_id desc, household_members.created_at;
$$;

grant execute on function public.household_members_list(uuid) to authenticated;
