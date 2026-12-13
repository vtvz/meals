import { defineEnvVars } from '@sveltejs/kit/env';

// Public + static: inlined into the bundle at build time (the site is plain static files).
// The publishable key is safe in the browser: access is enforced by RLS.
export const variables = defineEnvVars({
  PUBLIC_SUPABASE_URL: {
    public: true,
    static: true
  },
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
    public: true,
    static: true
  }
});
