<script lang="ts">
  import './layout.css';
  import { onMount, untrack } from 'svelte';
  import ReloadPrompt from '#lib/ReloadPrompt.svelte';
  import AppHeader from '#lib/components/AppHeader.svelte';
  import LoginForm from '#lib/components/LoginForm.svelte';
  import { auth } from '#lib/state/auth.svelte.js';
  import { family } from '#lib/state/family.svelte.js';
  import { catalog } from '#lib/state/catalog.svelte.js';
  import type { LayoutProps } from './$types';

  let { children }: LayoutProps = $props();

  // Track the session once for the whole app.
  onMount(() => auth.start());

  // The id, not the user object: a token refresh replaces the object, not the user.
  const userId = $derived(auth.user?.id ?? null);

  // Load the user's households on login, drop all data on logout.
  $effect(() => {
    if (userId) {
      // errors land in family.error
      untrack(() => void family.load());
    } else {
      untrack(() => {
        family.reset();
        catalog.reset();
      });
    }
  });

  // Load the content of the household that is currently open.
  $effect(() => {
    const householdId = family.currentId;
    if (householdId) {
      // errors land in catalog.error
      untrack(() => void catalog.load(householdId));
    }
  });
</script>

{#if !auth.ready}
  <p class="p-8 text-center text-slate-500">Загрузка…</p>
{:else if !auth.user}
  <LoginForm />
{:else}
  <div class="min-h-dvh bg-slate-50">
    <AppHeader />
    <main class="mx-auto max-w-2xl px-4 py-6">
      {#if family.error || catalog.error}
        <p class="mb-4 error-text" role="alert">{family.error || catalog.error}</p>
      {/if}
      {#if catalog.ready}
        {@render children()}
      {:else if !family.error && !catalog.error}
        <p class="text-center text-slate-500">Загрузка…</p>
      {/if}
    </main>
  </div>
{/if}

<ReloadPrompt />
