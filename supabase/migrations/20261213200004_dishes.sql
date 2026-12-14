-- Dishes of a household and their categories (many-to-many).
-- A dish has at least one category: save_dish() enforces it.

create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  notes text not null default '',
  -- not null means the dish is paused and hidden from lists
  paused_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index dishes_household_id_idx on public.dishes (household_id);

-- The category FK has no cascade: a category with dishes cannot be deleted.
-- It is deferred to commit, so deleting a whole household still works:
-- by then the household cascade has removed these rows via dishes.
create table public.dish_categories (
  dish_id uuid not null references public.dishes (id) on delete cascade,
  category_id uuid not null references public.categories (id) deferrable initially deferred,
  primary key (dish_id, category_id)
);

create index dish_categories_category_id_idx on public.dish_categories (category_id);

-- ---------------------------------------------------------------------------
-- Keep dishes.updated_at current
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger dishes_set_updated_at
  before update on public.dishes
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Grants and RLS policies
-- ---------------------------------------------------------------------------

-- dishes: full access for members.
grant select, insert (household_id, title, notes, paused_at), update (title, notes, paused_at), delete
  on public.dishes to authenticated;

create policy "Members manage dishes"
  on public.dishes for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- dish_categories: the dish and the category must belong to the same
-- household, and the user must be a member of it.
grant select, insert, delete on public.dish_categories to authenticated;

create policy "Members read dish categories"
  on public.dish_categories for select to authenticated
  using (
    exists (
      select 1
      from public.dishes
      where dishes.id = dish_categories.dish_id
        and public.is_household_member(dishes.household_id)
    )
  );

create policy "Members link dishes to categories"
  on public.dish_categories for insert to authenticated
  with check (
    exists (
      select 1
      from public.dishes
      join public.categories on categories.household_id = dishes.household_id
      where dishes.id = dish_categories.dish_id
        and categories.id = dish_categories.category_id
        and public.is_household_member(dishes.household_id)
    )
  );

create policy "Members unlink dishes from categories"
  on public.dish_categories for delete to authenticated
  using (
    exists (
      select 1
      from public.dishes
      where dishes.id = dish_categories.dish_id
        and public.is_household_member(dishes.household_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Views (security_invoker: the caller's RLS applies)
-- ---------------------------------------------------------------------------

create view public.categories_with_counts
with (security_invoker = true)
as
select
  categories.id,
  categories.household_id,
  categories.name,
  categories.sort_order,
  categories.created_at,
  -- all dishes, paused included: any of them blocks deleting the category
  (
    select count(*)
    from public.dish_categories
    where dish_categories.category_id = categories.id
  ) as dish_count
from public.categories;

grant select on public.categories_with_counts to authenticated;

-- ---------------------------------------------------------------------------
-- RPC
-- ---------------------------------------------------------------------------

-- Create or update a dish together with its categories in one transaction.
-- Runs as the caller, so RLS checks every statement.
create function public.save_dish(
  target_household_id uuid,
  dish_title text,
  dish_notes text,
  dish_category_ids uuid[],
  target_dish_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_dish_id uuid;
begin
  if coalesce(cardinality(dish_category_ids), 0) = 0 then
    raise exception 'A dish needs at least one category';
  end if;

  if target_dish_id is null then
    insert into public.dishes (household_id, title, notes)
    values (target_household_id, dish_title, coalesce(dish_notes, ''))
    returning id into saved_dish_id;
  else
    update public.dishes
    set title = dish_title,
        notes = coalesce(dish_notes, '')
    where id = target_dish_id
      and household_id = target_household_id
    returning id into saved_dish_id;

    if saved_dish_id is null then
      raise exception 'Dish not found';
    end if;

    delete from public.dish_categories
    where dish_id = saved_dish_id
      and category_id <> all (dish_category_ids);
  end if;

  insert into public.dish_categories (dish_id, category_id)
  select saved_dish_id, category_id
  from unnest(dish_category_ids) as category_id
  on conflict do nothing;

  return saved_dish_id;
end;
$$;

grant execute on function public.save_dish(uuid, text, text, uuid[], uuid) to authenticated;
