<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { catalog } from '#lib/state/catalog.svelte.js';
  import { formatRelativeDay, today } from '#lib/dates.js';
  import ChevronRight from '#lib/components/ChevronRight.svelte';
  import type { Dish } from '#lib/types.js';

  const categoryId = $derived(page.params.id ?? '');
  const category = $derived(catalog.category(categoryId));
  const activeDishes = $derived(catalog.dishesIn(categoryId, false));
  const pausedDishes = $derived(catalog.dishesIn(categoryId, true));

  let showPaused = $state(false);
  // id of the dish being marked, to disable its button meanwhile
  let markingDishId = $state<string | null>(null);
  let errorMessage = $state('');

  async function markCookedToday(dish: Dish) {
    markingDishId = dish.id;
    errorMessage = (await catalog.markCooked(dish.id, today())) ?? '';
    markingDishId = null;
  }
</script>

<svelte:head>
  <title>{category?.name ?? 'Категория'} · Mealoop</title>
</svelte:head>

{#snippet dishRow(dish: Dish)}
  <!-- The link stretches over the whole row (after:inset-0); the button sits above it. -->
  <li class="relative flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
    <a
      href={resolve('/dish/[id]', { id: dish.id })}
      class="min-w-0 flex-1 after:absolute after:inset-0"
    >
      <span class="block truncate font-medium text-slate-800">{dish.title}</span>
      <span class="text-sm text-slate-500">
        {dish.last_cooked_on ? formatRelativeDay(dish.last_cooked_on) : 'ещё не готовили'}
      </span>
    </a>
    {#if dish.paused_at === null}
      {#if dish.last_cooked_on === today()}
        <span class="text-sm text-emerald-700">✓ сегодня</span>
      {:else}
        <button
          type="button"
          class="relative btn-secondary btn-small"
          disabled={markingDishId !== null}
          onclick={() => markCookedToday(dish)}
        >
          Приготовил
        </button>
      {/if}
    {/if}
    <ChevronRight />
  </li>
{/snippet}

{#if !category}
  <p class="text-slate-500">Категория не найдена.</p>
  <a href={resolve('/')} class="mt-4 btn-secondary">К категориям</a>
{:else}
  <a href={resolve('/')} class="text-sm text-slate-500 hover:text-slate-700">← Категории</a>

  <div class="mt-2 mb-4 flex items-center justify-between gap-3">
    <h1 class="text-2xl font-semibold text-slate-900">{category.name}</h1>
    <a href={resolve('/category/[id]/new', { id: category.id })} class="btn-primary btn-small">
      + Блюдо
    </a>
  </div>

  {#if errorMessage}
    <p class="mb-4 error-text" role="alert">{errorMessage}</p>
  {/if}

  <ul class="divide-y divide-slate-100 card">
    {#each activeDishes as dish (dish.id)}
      {@render dishRow(dish)}
    {:else}
      <li class="px-4 py-6 text-center text-slate-500">Блюд пока нет</li>
    {/each}
  </ul>

  {#if pausedDishes.length > 0}
    <button
      type="button"
      class="mt-6 text-sm text-slate-500 hover:text-slate-700"
      onclick={() => (showPaused = !showPaused)}
    >
      {showPaused ? 'Скрыть' : 'Показать'} блюда на паузе ({pausedDishes.length})
    </button>

    {#if showPaused}
      <ul class="mt-2 divide-y divide-slate-100 card opacity-70">
        {#each pausedDishes as dish (dish.id)}
          {@render dishRow(dish)}
        {/each}
      </ul>
    {/if}
  {/if}
{/if}
