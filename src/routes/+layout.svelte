<script lang="ts">
	import ReloadPrompt from '#lib/ReloadPrompt.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}

<ReloadPrompt />
