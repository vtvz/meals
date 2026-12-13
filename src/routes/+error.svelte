<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';

  const isNotFound = $derived(page.status === 404);
  const title = $derived(isNotFound ? 'Page not found' : 'Something went wrong');
  const details = $derived(
    isNotFound ? 'The page you are looking for does not exist.' : page.error?.message
  );
</script>

<svelte:head>
  <title>{title} · Meals</title>
</svelte:head>

<main class="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
  <div class="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
    <p class="text-5xl font-bold text-emerald-700">{page.status}</p>
    <h1 class="mt-4 text-xl font-semibold text-slate-900">{title}</h1>
    {#if details}
      <p class="mt-2 text-sm text-slate-600">{details}</p>
    {/if}
    <a
      href={resolve('/')}
      class="mt-6 inline-block rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800"
    >
      Back to home
    </a>
  </div>
</main>
