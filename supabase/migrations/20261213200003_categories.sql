-- Dish categories of a household. A new household gets the default set.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (household_id, name)
);

-- categories: full access for members.
grant select, insert (household_id, name, sort_order), update (name, sort_order), delete
  on public.categories to authenticated;

create policy "Members manage categories"
  on public.categories for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Default categories for every new household
-- ---------------------------------------------------------------------------

create function public.create_default_categories(target_household_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.categories (household_id, name, sort_order)
  values
    (target_household_id, 'Завтраки', 10),
    (target_household_id, 'Супы', 20),
    (target_household_id, 'Вторые блюда', 30),
    (target_household_id, 'Гарниры', 40),
    (target_household_id, 'Салаты', 50),
    (target_household_id, 'Закуски', 60),
    (target_household_id, 'Выпечка', 70),
    (target_household_id, 'Десерты', 80);
$$;

create function public.handle_new_household()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.create_default_categories(new.id);
  return new;
end;
$$;

create trigger on_household_created
  after insert on public.households
  for each row
  execute function public.handle_new_household();

-- Households created before this migration.
select public.create_default_categories(id)
from public.households
where id not in (select household_id from public.categories);
