<script lang="ts">
  import { auth } from '#lib/state/auth.svelte.js';

  // Local form state only; the session lives in the shared auth state.
  let email = $state('');
  let password = $state('');
  let submitting = $state(false);
  let errorMessage = $state('');

  async function login(event: SubmitEvent) {
    event.preventDefault();
    submitting = true;
    errorMessage = '';

    const error = await auth.login(email, password);

    submitting = false;
    if (error) {
      errorMessage = error;
      return;
    }
    password = '';
  }
</script>

<svelte:head>
  <title>Вход · Mealoop</title>
</svelte:head>

<main class="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
  <div class="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
    <h1 class="mb-6 text-2xl font-semibold text-slate-900">Mealoop</h1>

    <form onsubmit={login} class="flex flex-col gap-4">
      <label class="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Email
        <input type="email" autocomplete="email" required bind:value={email} class="input" />
      </label>
      <label class="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Пароль
        <input
          type="password"
          autocomplete="current-password"
          required
          bind:value={password}
          class="input"
        />
      </label>
      <button type="submit" disabled={submitting} class="mt-2 btn-primary">
        {submitting ? 'Входим…' : 'Войти'}
      </button>
    </form>

    {#if errorMessage}
      <p class="mt-4 error-text" role="alert">{errorMessage}</p>
    {/if}
  </div>
</main>
