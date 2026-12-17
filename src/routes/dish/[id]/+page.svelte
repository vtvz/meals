<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { catalog } from '#lib/state/catalog.svelte.js';
  import { formatDay, formatRelativeDay, today } from '#lib/dates.js';
  import type { CookEvent } from '#lib/types.js';

  const dishId = $derived(page.params.id ?? '');
  const dish = $derived(catalog.dish(dishId));
  // In the order of the category list, so the back link is predictable.
  const dishCategories = $derived(
    catalog.categories.filter((category) => (dish?.category_ids ?? []).includes(category.id))
  );
  const backCategory = $derived(dishCategories[0]);

  let history = $state<CookEvent[]>([]);
  let cookedOn = $state(today());
  let busy = $state(false);
  let errorMessage = $state('');

  async function loadHistory(id: string) {
    const result = await catalog.history(id);
    history = result.events;
    errorMessage = result.error ?? '';
  }

  $effect(() => {
    const id = dishId;
    untrack(() => void loadHistory(id));
  });

  // Runs a dish action, then refreshes the history it may have changed.
  async function run(action: () => Promise<string | null>) {
    busy = true;
    errorMessage = (await action()) ?? '';
    if (!errorMessage) {
      await loadHistory(dishId);
    }
    busy = false;
  }

  async function markCooked(event: SubmitEvent) {
    event.preventDefault();
    await run(() => catalog.markCooked(dishId, cookedOn));
  }

  async function deleteEvent(cookEvent: CookEvent) {
    if (confirm(`Удалить отметку за ${formatDay(cookEvent.cooked_on)}?`)) {
      await run(() => catalog.deleteCookEvent(cookEvent.id));
    }
  }

  async function deleteDish() {
    if (!dish || !confirm(`Удалить блюдо «${dish.title}» вместе с историей?`)) {
      return;
    }
    // Remember where to go back: the dish and its categories disappear on delete.
    const backPath = backCategory
      ? resolve('/category/[id]', { id: backCategory.id })
      : resolve('/');
    busy = true;
    errorMessage = (await catalog.deleteDish(dishId)) ?? '';
    busy = false;
    if (!errorMessage) {
      await goto(backPath);
    }
  }
</script>

<svelte:head>
  <title>{dish?.title ?? 'Блюдо'} · Mealoop</title>
</svelte:head>

{#if !dish}
  <p class="text-slate-500">Блюдо не найдено.</p>
  <a href={resolve('/')} class="mt-4 btn-secondary">К категориям</a>
{:else}
  {#if backCategory}
    <a
      href={resolve('/category/[id]', { id: backCategory.id })}
      class="text-sm text-slate-500 hover:text-slate-700"
    >
      ← {backCategory.name}
    </a>
  {/if}

  <div class="mt-2 mb-2 flex items-start justify-between gap-3">
    <h1 class="text-2xl font-semibold text-slate-900">{dish.title}</h1>
    <a href={resolve('/dish/[id]/edit', { id: dish.id })} class="btn-secondary btn-small">
      Изменить
    </a>
  </div>

  <div class="mb-4 flex flex-wrap items-center gap-2 text-sm">
    {#each dishCategories as category (category.id)}
      <a
        href={resolve('/category/[id]', { id: category.id })}
        class="rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-700 hover:bg-slate-300"
      >
        {category.name}
      </a>
    {/each}
    {#if dish.paused_at !== null}
      <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">На паузе</span>
    {/if}
  </div>

  {#if errorMessage}
    <p class="mb-4 error-text" role="alert">{errorMessage}</p>
  {/if}

  <section class="mb-4 card p-5">
    <p class="mb-3 text-slate-700">
      {#if dish.last_cooked_on}
        Последний раз: <span class="font-medium">{formatDay(dish.last_cooked_on)}</span>
        <span class="text-slate-500">({formatRelativeDay(dish.last_cooked_on)})</span>
      {:else}
        Ещё не готовили
      {/if}
    </p>
    <form onsubmit={markCooked} class="flex flex-wrap items-center gap-2">
      <input
        type="date"
        required
        max={today()}
        bind:value={cookedOn}
        aria-label="Дата приготовления"
        class="input w-auto py-1.5"
      />
      <button type="submit" disabled={busy} class="btn-primary">Приготовил</button>
    </form>
  </section>

  {#if dish.notes.trim()}
    <section class="mb-4 card p-5">
      <h2 class="mb-2 text-sm font-medium text-slate-500">Заметка</h2>
      <p class="break-words whitespace-pre-wrap text-slate-800">{dish.notes}</p>
    </section>
  {/if}

  <section class="mb-6 card p-5">
    <h2 class="mb-2 text-sm font-medium text-slate-500">
      История {#if history.length > 0}({history.length}){/if}
    </h2>
    {#if history.length === 0}
      <p class="text-sm text-slate-500">Отметок пока нет</p>
    {:else}
      <ul class="divide-y divide-slate-100">
        {#each history as cookEvent (cookEvent.id)}
          <li class="flex items-center justify-between gap-3 py-2 text-sm">
            <span>
              {formatDay(cookEvent.cooked_on)}
              <span class="text-slate-500">· {formatRelativeDay(cookEvent.cooked_on)}</span>
            </span>
            <button
              type="button"
              class="text-slate-400 hover:text-red-700"
              disabled={busy}
              onclick={() => deleteEvent(cookEvent)}
              aria-label="Удалить отметку"
            >
              ✕
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <div class="flex flex-wrap gap-2">
    {#if dish.paused_at === null}
      <button
        type="button"
        class="btn-secondary"
        disabled={busy}
        onclick={() => run(() => catalog.setPaused(dishId, true))}
      >
        Поставить на паузу
      </button>
    {:else}
      <button
        type="button"
        class="btn-secondary"
        disabled={busy}
        onclick={() => run(() => catalog.setPaused(dishId, false))}
      >
        Снять с паузы
      </button>
    {/if}
    <button type="button" class="btn-danger" disabled={busy} onclick={deleteDish}>Удалить</button>
  </div>
{/if}
