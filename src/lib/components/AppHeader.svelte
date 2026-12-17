<script lang="ts">
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { auth } from '#lib/state/auth.svelte.js';
  import { family } from '#lib/state/family.svelte.js';

  async function switchHousehold(event: Event) {
    const select = event.currentTarget as HTMLSelectElement;
    family.select(select.value);
    // Pages of the previous household make no sense in the new one.
    await goto(resolve('/'));
  }

  async function logout() {
    await auth.logout();
  }
</script>

<header class="border-b border-slate-200 bg-white">
  <div class="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
    <a href={resolve('/')} class="text-lg font-semibold text-emerald-800">Mealoop</a>

    {#if family.households.length > 1}
      <select
        value={family.currentId}
        onchange={switchHousehold}
        aria-label="Семья"
        class="min-w-0 rounded-lg border-slate-300 py-1 text-sm"
      >
        {#each family.households as household (household.id)}
          <option value={household.id}>{household.name}</option>
        {/each}
      </select>
    {:else if family.current}
      <span class="truncate text-sm text-slate-500">{family.current.name}</span>
    {/if}

    <nav class="ml-auto flex items-center gap-2">
      <a href={resolve('/family')} class="relative btn-secondary btn-small">
        Семья
        {#if family.receivedInvites.length > 0}
          <span
            class="absolute -top-1.5 -right-1.5 rounded-full bg-emerald-600 px-1.5 text-xs text-white"
            title="Новые приглашения"
          >
            {family.receivedInvites.length}
          </span>
        {/if}
      </a>
      <button type="button" onclick={logout} class="btn-secondary btn-small">Выйти</button>
    </nav>
  </div>
</header>
