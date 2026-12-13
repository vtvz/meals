<script lang="ts">
  import './layout.css';
  import { onMount } from 'svelte';
  import ReloadPrompt from '#lib/ReloadPrompt.svelte';
  import { auth } from '#lib/state/auth.svelte.js';
  import type { LayoutProps } from './$types';

  let { children }: LayoutProps = $props();

  // Track the session once for the whole app.
  onMount(() => auth.start());
</script>

{@render children()}

<ReloadPrompt />
