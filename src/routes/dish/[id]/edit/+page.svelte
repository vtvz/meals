<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import DishForm from '#lib/components/DishForm.svelte';
  import { catalog } from '#lib/state/catalog.svelte.js';
  import type { DishDraft } from '#lib/types.js';

  const dishId = $derived(page.params.id ?? '');
  const dish = $derived(catalog.dish(dishId));

  async function save(draft: DishDraft): Promise<string | null> {
    const result = await catalog.saveDish(draft, dishId);
    if (result.error !== null) {
      return result.error;
    }
    await goto(resolve('/dish/[id]', { id: dishId }));
    return null;
  }
</script>

<svelte:head>
  <title>Изменить блюдо · Mealoop</title>
</svelte:head>

{#if !dish}
  <p class="text-slate-500">Блюдо не найдено.</p>
{:else}
  <a
    href={resolve('/dish/[id]', { id: dish.id })}
    class="text-sm text-slate-500 hover:text-slate-700"
  >
    ← {dish.title}
  </a>
  <h1 class="mt-2 mb-4 text-2xl font-semibold text-slate-900">Изменить блюдо</h1>

  <!-- keyed: a different dish gets a fresh form -->
  {#key dish.id}
    <DishForm
      initial={{ title: dish.title, notes: dish.notes, categoryIds: dish.category_ids ?? [] }}
      submitLabel="Сохранить"
      onsubmit={save}
    />
  {/key}
{/if}
