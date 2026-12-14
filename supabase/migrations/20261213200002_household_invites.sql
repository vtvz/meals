-- Invites into a household by email.
--
-- The owner invites an existing user; the user sees the invite via
-- my_invites() and accepts it with accept_invite() or declines (deletes) it.

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email <> ''),
  invited_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (household_id, email)
);

create index household_invites_email_idx on public.household_invites (email);

-- household_invites: the owner manages them; the invitee reads and declines.
grant select, insert (household_id, email), delete on public.household_invites to authenticated;

create policy "Owner and invitee read invites"
  on public.household_invites for select to authenticated
  using (public.is_household_owner(household_id) or email = lower(auth.email()));

create policy "Owner creates invites"
  on public.household_invites for insert to authenticated
  with check (public.is_household_owner(household_id) and invited_by = auth.uid());

create policy "Owner revokes, invitee declines"
  on public.household_invites for delete to authenticated
  using (public.is_household_owner(household_id) or email = lower(auth.email()));

-- Invites addressed to the current user, with the household and owner shown.
create function public.my_invites()
returns table (id uuid, household_id uuid, household_name text, owner_email text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    household_invites.id,
    households.id,
    households.name,
    users.email::text,
    household_invites.created_at
  from public.household_invites
  join public.households on households.id = household_invites.household_id
  join auth.users on users.id = households.owner_id
  where household_invites.email = lower(auth.email())
  order by household_invites.created_at;
$$;

grant execute on function public.my_invites() to authenticated;

-- Accept an invite addressed to the current user.
create function public.accept_invite(invite_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invited_household_id uuid;
begin
  delete from public.household_invites
  where id = invite_id
    and email = lower(auth.email())
  returning household_id into invited_household_id;

  if invited_household_id is null then
    raise exception 'Invite not found';
  end if;

  insert into public.household_members (household_id, user_id)
  values (invited_household_id, auth.uid())
  on conflict do nothing;

  return invited_household_id;
end;
$$;

grant execute on function public.accept_invite(uuid) to authenticated;
