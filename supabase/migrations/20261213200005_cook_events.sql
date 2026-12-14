-- Cooking history: one row per day a dish was cooked.
-- dishes_with_stats sorts lists by the last cooked day.

create table public.cook_events (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid not null references public.dishes (id) on delete cascade,
  -- a calendar day picked by the user, so no time zone issues
  cooked_on date not null default current_date,
  -- no FK on purpose: with "on delete set null", deleting a user breaks the
  -- cascade (it updates rows that the same cascade is deleting)
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index cook_events_dish_id_cooked_on_idx on public.cook_events (dish_id, cooked_on desc);

-- cook_events: members read, add, fix the date and delete.
grant select, insert (dish_id, cooked_on), update (cooked_on), delete
  on public.cook_events to authenticated;

create policy "Members manage cook events"
  on public.cook_events for all to authenticated
  using (
    exists (
      select 1
      from public.dishes
      where dishes.id = cook_events.dish_id
        and public.is_household_member(dishes.household_id)
    )
  )
  with check (
    exists (
      select 1
      from public.dishes
      where dishes.id = cook_events.dish_id
        and public.is_household_member(dishes.household_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Views (security_invoker: the caller's RLS applies)
-- ---------------------------------------------------------------------------

create view public.dishes_with_stats
with (security_invoker = true)
as
select
  dishes.id,
  dishes.household_id,
  dishes.title,
  dishes.notes,
  dishes.paused_at,
  dishes.created_at,
  dishes.updated_at,
  (
    select max(cook_events.cooked_on)
    from public.cook_events
    where cook_events.dish_id = dishes.id
  ) as last_cooked_on,
  (
    select count(*)
    from public.cook_events
    where cook_events.dish_id = dishes.id
  ) as times_cooked,
  coalesce(
    (
      select array_agg(dish_categories.category_id)
      from public.dish_categories
      where dish_categories.dish_id = dishes.id
    ),
    '{}'
  ) as category_ids
from public.dishes;

grant select on public.dishes_with_stats to authenticated;
