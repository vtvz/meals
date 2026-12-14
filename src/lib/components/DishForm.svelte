<script lang="ts">
  import { catalog } from '#lib/state/catalog.svelte.js';
  import type { DishDraft } from '#lib/types.js';

  interface Props {
    initial: DishDraft;
    submitLabel: string;
    // Returns an error message, or null on success.
    onsubmit: (draft: DishDraft) => Promise<string | null>;
  }

  let { initial, submitLabel, onsubmit }: Props = $props();

  // The form edits its own copy; `initial` only seeds it.
  // svelte-ignore state_referenced_locally
  let title = $state(initial.title);
  // svelte-ignore state_referenced_locally
  let notes = $state(initial.notes);
  // svelte-ignore state_referenced_locally
  let categoryIds = $state([...initial.categoryIds]);
  let submitting = $state(false);
  let errorMessage = $state('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (categoryIds.length === 0) {
      errorMessage = 'Выберите хотя бы одну категорию';
      return;
    }

    submitting = true;
    errorMessage = (await onsubmit({ title, notes, categoryIds })) ?? '';
    submitting = false;
  }
</script>

<form onsubmit={submit} class="flex flex-col gap-5 card p-5">
  <label class="flex flex-col gap-1 text-sm font-medium text-slate-700">
    Название
    <input type="text" required bind:value={title} class="input" />
  </label>

  <fieldset>
    <legend class="mb-2 text-sm font-medium text-slate-700">Категории</legend>
    <div class="flex flex-wrap gap-2">
      {#each catalog.categories as category (category.id)}
        <label
          class="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-checked:border-emerald-600 has-checked:bg-emerald-50"
        >
          <input
            type="checkbox"
            value={category.id}
            bind:group={categoryIds}
            class="rounded text-emerald-700 focus:ring-emerald-600"
          />
          {category.name}
        </label>
      {/each}
    </div>
  </fieldset>

  <label class="flex flex-col gap-1 text-sm font-medium text-slate-700">
    Заметка
    <textarea
      bind:value={notes}
      rows="10"
      placeholder="Рецепт, ссылки, всё, что нужно помнить"
      class="input font-normal"></textarea>
  </label>

  {#if errorMessage}
    <p class="error-text" role="alert">{errorMessage}</p>
  {/if}

  <button type="submit" disabled={submitting} class="btn-primary self-start">
    {submitting ? 'Сохраняем…' : submitLabel}
  </button>
</form>
