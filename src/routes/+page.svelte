<script lang="ts">
  import { resolve } from '$app/paths';
  import { catalog } from '#lib/state/catalog.svelte.js';
  import { family } from '#lib/state/family.svelte.js';
  import ChevronRight from '#lib/components/ChevronRight.svelte';
  import type { Category } from '#lib/types.js';

  let editing = $state(false);
  let newCategoryName = $state('');
  let busy = $state(false);
  let errorMessage = $state('');

  // Runs a category action, showing its error and blocking other actions meanwhile.
  async function run(action: () => Promise<string | null>) {
    busy = true;
    errorMessage = (await action()) ?? '';
    busy = false;
  }

  async function addCategory(event: SubmitEvent) {
    event.preventDefault();
    await run(() => catalog.addCategory(newCategoryName));
    if (!errorMessage) {
      newCategoryName = '';
    }
  }

  async function renameCategory(category: Category, event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const name = input.value.trim();
    if (!name) {
      input.value = category.name;
      return;
    }
    if (name !== category.name) {
      await run(() => catalog.renameCategory(category.id, name));
    }
  }

  async function deleteCategory(category: Category) {
    if (confirm(`Удалить категорию «${category.name}»?`)) {
      await run(() => catalog.deleteCategory(category.id));
    }
  }

  function activeDishCount(categoryId: string): number {
    return catalog.dishesIn(categoryId, false).length;
  }
</script>

<svelte:head>
  <title>Категории · Mealoop</title>
</svelte:head>

{#if family.receivedInvites.length > 0}
  <a
    href={resolve('/family')}
    class="mb-4 block rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100"
  >
    Вас пригласили в семью. Открыть приглашения →
  </a>
{/if}

<div class="mb-4 flex items-center justify-between gap-3">
  <h1 class="text-2xl font-semibold text-slate-900">Категории</h1>
  <button type="button" class="btn-secondary btn-small" onclick={() => (editing = !editing)}>
    {editing ? 'Готово' : 'Изменить'}
  </button>
</div>

{#if errorMessage}
  <p class="mb-4 error-text" role="alert">{errorMessage}</p>
{/if}

<ul class="divide-y divide-slate-100 card">
  {#each catalog.categories as category, index (category.id)}
    <li class="flex items-center gap-2 px-4 py-3">
      {#if editing}
        <input
          type="text"
          value={category.name}
          onchange={(event) => renameCategory(category, event)}
          aria-label="Название категории"
          class="input py-1"
        />
        <button
          type="button"
          class="btn-secondary btn-small"
          disabled={busy || index === 0}
          onclick={() => run(() => catalog.moveCategory(category.id, -1))}
          aria-label="Выше"
        >
          ↑
        </button>
        <button
          type="button"
          class="btn-secondary btn-small"
          disabled={busy || index === catalog.categories.length - 1}
          onclick={() => run(() => catalog.moveCategory(category.id, 1))}
          aria-label="Ниже"
        >
          ↓
        </button>
        <button
          type="button"
          class="btn-danger btn-small"
          disabled={busy || (category.dish_count ?? 0) > 0}
          title={(category.dish_count ?? 0) > 0 ? 'В категории есть блюда' : 'Удалить'}
          onclick={() => deleteCategory(category)}
          aria-label="Удалить"
        >
          ✕
        </button>
      {:else}
        <a
          href={resolve('/category/[id]', { id: category.id })}
          class="flex flex-1 items-center justify-between gap-3 text-slate-800 hover:text-emerald-800"
        >
          <span class="font-medium">{category.name}</span>
          <span class="flex items-center gap-1 text-sm text-slate-400">
            {activeDishCount(category.id)}
            <ChevronRight />
          </span>
        </a>
      {/if}
    </li>
  {:else}
    <li class="px-4 py-6 text-center text-slate-500">Категорий пока нет</li>
  {/each}
</ul>

{#if editing}
  <form onsubmit={addCategory} class="mt-4 flex gap-2">
    <input
      type="text"
      required
      bind:value={newCategoryName}
      placeholder="Новая категория"
      class="input"
    />
    <button type="submit" disabled={busy} class="btn-primary">Добавить</button>
  </form>
{/if}
