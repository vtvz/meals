<script lang="ts">
  import { useRegisterSW } from 'virtual:pwa-register/svelte';

  const { needRefresh, updateServiceWorker } = useRegisterSW();
</script>

{#if $needRefresh}
  <div
    class="fixed right-4 bottom-4 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm shadow-lg ring-1 ring-slate-200"
    role="alert"
  >
    <span class="text-slate-700">A new version is available.</span>
    <button
      onclick={() => updateServiceWorker()}
      class="rounded-md bg-emerald-700 px-3 py-1 font-medium text-white hover:bg-emerald-800"
    >
      Reload
    </button>
    <button
      onclick={() => needRefresh.set(false)}
      class="rounded-md px-3 py-1 text-slate-600 hover:bg-slate-100"
    >
      Later
    </button>
  </div>
{/if}
