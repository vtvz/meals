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

<main>
	<h1>Meals</h1>

	{#if loading}
		<p>Loading…</p>
	{:else if session}
		<p>Welcome, {session.user.email}!</p>
		<button onclick={logout}>Log out</button>
	{:else}
		<form onsubmit={login}>
			<label>
				Email
				<input type="email" autocomplete="email" required bind:value={email} />
			</label>
			<label>
				Password
				<input type="password" autocomplete="current-password" required bind:value={password} />
			</label>
			<button type="submit" disabled={submitting}>
				{submitting ? 'Logging in…' : 'Log in'}
			</button>
		</form>
	{/if}

	{#if errorMessage}
		<p class="error" role="alert">{errorMessage}</p>
	{/if}
</main>

<style>
	main {
		max-width: 20rem;
		margin: 3rem auto;
		padding: 0 1rem;
		font-family: system-ui, sans-serif;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	input,
	button {
		padding: 0.5rem;
		font: inherit;
	}

	.error {
		color: #b00020;
	}
</style>
