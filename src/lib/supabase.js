import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

const REMEMBER_ME_KEY = 'exam_tracker_remember_me';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your_supabase_project_url') &&
    !supabaseAnonKey.includes('your_supabase_anon_key')
);

/**
 * Storage adapter supporting "Remember me" persistence:
 * - Remember me = true  -> window.localStorage (persists across restarts)
 * - Remember me = false -> window.sessionStorage (clears when tab/browser closes)
 */
const authStorage = {
  getItem(key) {
    const preferSessionOnly =
      window.localStorage.getItem(REMEMBER_ME_KEY) === 'false';
    if (preferSessionOnly) {
      return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    }
    return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
  },
  setItem(key, value) {
    const preferSessionOnly =
      window.localStorage.getItem(REMEMBER_ME_KEY) === 'false';
    if (preferSessionOnly) {
      window.sessionStorage.setItem(key, value);
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
      window.sessionStorage.removeItem(key);
    }
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export function setRememberMePreference(rememberMe) {
  window.localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: authStorage,
      },
    })
  : null;
