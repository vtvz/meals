<script lang="ts">
  import type { Session } from '@supabase/supabase-js';
  import { onMount } from 'svelte';
  import { supabase } from '#lib/supabase.js';

  let session = $state<Session | null>(null);
  let loading = $state(true);
  let submitting = $state(false);
  let errorMessage = $state('');

  let email = $state('');
  let password = $state('');

  onMount(() => {
    // Fires INITIAL_SESSION right away (restored from localStorage), then on every login/logout.
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      session = newSession;
      loading = false;
    });

    return () => data.subscription.unsubscribe();
  });

  async function login(event: SubmitEvent) {
    event.preventDefault();
    submitting = true;
    errorMessage = '';

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    submitting = false;
    if (error) {
      errorMessage = error.message;
      return;
    }
    password = '';
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      errorMessage = error.message;
    }
  }
</script>

<svelte:head>
  <title>Meals</title>
</svelte:head>

<main class="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
  <div class="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
    <h1 class="mb-6 text-2xl font-semibold text-slate-900">Meals</h1>

    {#if loading}
      <p class="text-slate-500">Loading…</p>
    {:else if session}
      <p class="mb-6 text-slate-700">
        Welcome, <span class="font-medium text-slate-900">{session.user.email}</span>!
      </p>
      <button
        onclick={logout}
        class="w-full rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
      >
        Log out
      </button>
    {:else}
      <form onsubmit={login} class="flex flex-col gap-4">
        <label class="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Email
          <input
            type="email"
            autocomplete="email"
            required
            bind:value={email}
            class="rounded-lg border-slate-300 focus:border-emerald-600 focus:ring-emerald-600"
          />
        </label>
        <label class="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Password
          <input
            type="password"
            autocomplete="current-password"
            required
            bind:value={password}
            class="rounded-lg border-slate-300 focus:border-emerald-600 focus:ring-emerald-600"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          class="mt-2 rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    {/if}

    {#if errorMessage}
      <p class="mt-4 text-sm text-red-700" role="alert">{errorMessage}</p>
    {/if}
  </div>
</main>
