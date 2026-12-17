import tailwindcss from '@tailwindcss/vite';
import process from 'node:process';
import adapter from '@sveltejs/adapter-static';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vite';

// Served from https://vtvz.me/mealoop/ in production (the repo name), from the root in dev.
const isDev = process.argv.includes('dev');
const basePath = isDev ? '' : '/mealoop';
const scope = `${basePath}/`;

// GitHub Pages serves 404.html for unknown paths, which boots the SPA on any deep link.
const fallbackPage = '404.html';

export default defineConfig({
  plugins: [
    tailwindcss(),
    withPwa(
      {
        compilerOptions: {
          // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
          runes: ({ filename }) =>
            filename.split(/[/\\]/).includes('node_modules') ? undefined : true
        },
        adapter: adapter({ fallback: fallbackPage }),
        paths: { base: basePath }
      },
      {
        strategies: 'generateSW',
        registerType: 'prompt',
        injectRegister: false,
        scope,
        base: scope,
        pwaAssets: { config: true },
        manifest: {
          name: 'Mealoop',
          short_name: 'Mealoop',
          start_url: scope,
          scope,
          display: 'standalone',
          theme_color: '#ffffff',
          background_color: '#ffffff'
        },
        generateSW: {
          globPatterns: ['client/**/*.{js,css,ico,png,svg,webp,woff,woff2,webmanifest}']
        },
        kit: {
          adapterFallback: fallbackPage,
          spa: true,
          includeVersionFile: true
        }
      }
    )
  ]
});
