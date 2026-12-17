<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import DishForm from '#lib/components/DishForm.svelte';
  import { catalog } from '#lib/state/catalog.svelte.js';
  import type { DishDraft } from '#lib/types.js';

  // The category the dish is added from is preselected.
  const categoryId = $derived(page.params.id ?? '');
  const category = $derived(catalog.category(categoryId));

  async function create(draft: DishDraft): Promise<string | null> {
    const result = await catalog.saveDish(draft);
    if (result.error !== null) {
      return result.error;
    }
    await goto(resolve('/category/[id]', { id: categoryId }));
    return null;
  }
</script>

<svelte:head>
  <title>Новое блюдо · Mealoop</title>
</svelte:head>

{#if !category}
  <p class="text-slate-500">Категория не найдена.</p>
{:else}
  <a
    href={resolve('/category/[id]', { id: category.id })}
    class="text-sm text-slate-500 hover:text-slate-700"
  >
    ← {category.name}
  </a>
  <h1 class="mt-2 mb-4 text-2xl font-semibold text-slate-900">Новое блюдо</h1>

  <DishForm
    initial={{ title: '', notes: '', categoryIds: [category.id] }}
    submitLabel="Добавить"
    onsubmit={create}
  />
{/if}
