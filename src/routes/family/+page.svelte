<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { auth } from '#lib/state/auth.svelte.js';
  import { family } from '#lib/state/family.svelte.js';
  import type { Member } from '#lib/types.js';

  // Follows the open household, but the rename field can overwrite it.
  let householdName = $derived(family.current?.name ?? '');
  let inviteEmail = $state('');
  let busy = $state(false);
  let errorMessage = $state('');

  // Reload members whenever another household is opened.
  $effect(() => {
    const householdId = family.currentId;
    if (householdId) {
      untrack(() => void run(() => family.loadMembers()));
    }
  });

  // Runs a family action, showing its error and blocking other actions meanwhile.
  async function run(action: () => Promise<string | null>): Promise<boolean> {
    busy = true;
    errorMessage = (await action()) ?? '';
    busy = false;
    return !errorMessage;
  }

  async function rename(event: SubmitEvent) {
    event.preventDefault();
    await run(() => family.rename(householdName));
  }

  async function invite(event: SubmitEvent) {
    event.preventDefault();
    if (await run(() => family.invite(inviteEmail))) {
      inviteEmail = '';
    }
  }

  async function removeMember(member: Member) {
    if (confirm(`Удалить ${member.email} из семьи?`)) {
      await run(() => family.removeMember(member.user_id));
    }
  }

  async function leave() {
    if (!family.current || !confirm(`Выйти из семьи «${family.current.name}»?`)) {
      return;
    }
    if (await run(() => family.leave())) {
      await goto(resolve('/'));
    }
  }

  async function acceptInvite(inviteId: string) {
    if (await run(() => family.acceptInvite(inviteId))) {
      await goto(resolve('/'));
    }
  }
</script>

<svelte:head>
  <title>Семья · Mealoop</title>
</svelte:head>

<h1 class="mb-4 text-2xl font-semibold text-slate-900">Семья</h1>

{#if errorMessage}
  <p class="mb-4 error-text" role="alert">{errorMessage}</p>
{/if}

{#if family.receivedInvites.length > 0}
  <section class="mb-4 card p-5">
    <h2 class="mb-3 font-medium text-slate-900">Приглашения</h2>
    <ul class="flex flex-col gap-3">
      {#each family.receivedInvites as invite (invite.id)}
        <li class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-slate-700">
            «{invite.household_name}» от {invite.owner_email}
          </span>
          <span class="flex gap-2">
            <button
              type="button"
              class="btn-primary btn-small"
              disabled={busy}
              onclick={() => acceptInvite(invite.id)}
            >
              Принять
            </button>
            <button
              type="button"
              class="btn-secondary btn-small"
              disabled={busy}
              onclick={() => run(() => family.declineInvite(invite.id))}
            >
              Отклонить
            </button>
          </span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

{#if family.current}
  <section class="mb-4 card p-5">
    {#if family.isOwner}
      <form onsubmit={rename} class="flex gap-2">
        <input
          type="text"
          required
          bind:value={householdName}
          aria-label="Название семьи"
          class="input"
        />
        <button
          type="submit"
          class="btn-secondary"
          disabled={busy || householdName.trim() === family.current.name}
        >
          Переименовать
        </button>
      </form>
    {:else}
      <p class="font-medium text-slate-900">{family.current.name}</p>
      <p class="text-sm text-slate-500">Вы гость в этой семье</p>
    {/if}
  </section>

  <section class="mb-4 card p-5">
    <h2 class="mb-3 font-medium text-slate-900">Участники</h2>
    <ul class="divide-y divide-slate-100">
      {#each family.members as member (member.user_id)}
        <li class="flex items-center justify-between gap-3 py-2">
          <span class="min-w-0 truncate text-slate-700">
            {member.email}
            {#if member.is_owner}<span class="text-sm text-slate-500">· владелец</span>{/if}
            {#if member.user_id === auth.user?.id}<span class="text-sm text-slate-500">
                · вы
              </span>{/if}
          </span>
          {#if family.isOwner && !member.is_owner}
            <button
              type="button"
              class="btn-danger btn-small"
              disabled={busy}
              onclick={() => removeMember(member)}
            >
              Удалить
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  </section>

  {#if family.isOwner}
    <section class="mb-4 card p-5">
      <h2 class="mb-1 font-medium text-slate-900">Пригласить</h2>
      <p class="mb-3 text-sm text-slate-500">
        У человека уже должен быть аккаунт. Приглашение появится у него в приложении.
      </p>
      <form onsubmit={invite} class="flex gap-2">
        <input
          type="email"
          required
          bind:value={inviteEmail}
          placeholder="email@example.com"
          aria-label="Email"
          class="input"
        />
        <button type="submit" class="btn-primary" disabled={busy}>Пригласить</button>
      </form>

      {#if family.sentInvites.length > 0}
        <h3 class="mt-4 mb-2 text-sm font-medium text-slate-500">Ожидают ответа</h3>
        <ul class="divide-y divide-slate-100">
          {#each family.sentInvites as invite (invite.id)}
            <li class="flex items-center justify-between gap-3 py-2">
              <span class="min-w-0 truncate text-slate-700">{invite.email}</span>
              <button
                type="button"
                class="btn-secondary btn-small"
                disabled={busy}
                onclick={() => run(() => family.revokeInvite(invite.id))}
              >
                Отозвать
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {:else}
    <button type="button" class="btn-danger" disabled={busy} onclick={leave}>
      Выйти из семьи
    </button>
  {/if}
{/if}
