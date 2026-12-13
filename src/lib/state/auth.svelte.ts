import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '#lib/supabase.js';

// Single source of truth for authentication. Components read the fields and call the methods;
// they never talk to supabase.auth directly. A shared instance is safe because the app is
// client-only (ssr = false), so there is no cross-request state leakage.
class AuthState {
  session = $state<Session | null>(null);
  // false until Supabase has restored (or ruled out) a saved session
  ready = $state(false);

  user = $derived<User | null>(this.session?.user ?? null);
  isLoggedIn = $derived(this.session !== null);

  #unsubscribe: (() => void) | null = null;

  // Starts tracking the session. Returns a cleanup function for onMount.
  start(): () => void {
    if (!this.#unsubscribe) {
      // Fires INITIAL_SESSION right away, then on every login, logout and token refresh.
      const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
        this.session = newSession;
        this.ready = true;
      });
      this.#unsubscribe = () => data.subscription.unsubscribe();
    }

    return () => this.stop();
  }

  stop(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = null;
  }

  // Returns an error message, or null on success.
  async login(email: string, password: string): Promise<string | null> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }

  // Returns an error message, or null on success.
  async logout(): Promise<string | null> {
    const { error } = await supabase.auth.signOut();
    return error ? error.message : null;
  }
}

export const auth = new AuthState();
