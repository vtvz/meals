<script lang="ts">
	import { useRegisterSW } from 'virtual:pwa-register/svelte';

	const { needRefresh, updateServiceWorker } = useRegisterSW();
</script>

{#if $needRefresh}
	<div class="prompt" role="alert">
		<span>A new version is available.</span>
		<button onclick={() => updateServiceWorker()}>Reload</button>
		<button onclick={() => needRefresh.set(false)}>Later</button>
	</div>
{/if}

<style>
	.prompt {
		position: fixed;
		right: 1rem;
		bottom: 1rem;
		display: flex;
		gap: 0.5rem;
		align-items: center;
		padding: 0.75rem 1rem;
		border: 1px solid #ccc;
		border-radius: 0.5rem;
		background: #fff;
	}
</style>
