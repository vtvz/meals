import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import type { Database } from '#lib/database.types.js';

// Browser-only client: every request runs as the signed-in user, so RLS decides access.
// Other projects on the same origin (vtvz.me/<path>) share localStorage, so the session key
// is named after this project instead of the default one derived from the Supabase URL.
export const supabase = createClient<Database>(
  PUBLIC_SUPABASE_URL,
  PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { storageKey: 'mealoop.auth' } }
);
