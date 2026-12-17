<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';

  // Rendered inside the root layout, so no page frame of its own.
  const isNotFound = $derived(page.status === 404);
  const title = $derived(isNotFound ? 'Страница не найдена' : 'Что-то пошло не так');
  const details = $derived(isNotFound ? 'Такой страницы нет.' : page.error?.message);
</script>

<svelte:head>
  <title>{title} · Mealoop</title>
</svelte:head>

<div class="mx-auto max-w-sm card p-8 text-center">
  <p class="text-5xl font-bold text-emerald-700">{page.status}</p>
  <h1 class="mt-4 text-xl font-semibold text-slate-900">{title}</h1>
  {#if details}
    <p class="mt-2 text-sm text-slate-600">{details}</p>
  {/if}
  <a href={resolve('/')} class="mt-6 btn-primary">На главную</a>
</div>
