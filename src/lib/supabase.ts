import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

const SESSION_PERSISTENCE_KEY = 'rac_ally_persist_session';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseUrl.includes('your-project-ref') &&
  !supabaseKey.includes('your-supabase-publishable');

export function getSessionPersistencePreference(): boolean {
  try {
    return window.localStorage.getItem(SESSION_PERSISTENCE_KEY) !== 'session';
  } catch {
    return true;
  }
}

export function setSessionPersistencePreference(persistent: boolean): void {
  try {
    window.localStorage.setItem(SESSION_PERSISTENCE_KEY, persistent ? 'persistent' : 'session');
  } catch {
    // ignore storage failures in restricted contexts
  }
}

function createAdaptiveSessionStorage(): SupportedStorage | undefined {
  if (typeof window === 'undefined') return undefined;
  return {
    getItem: (key: string) => {
      try {
        return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key: string, value: string) => {
      try {
        if (getSessionPersistencePreference()) {
          window.localStorage.setItem(key, value);
          window.sessionStorage.removeItem(key);
        } else {
          window.sessionStorage.setItem(key, value);
          window.localStorage.removeItem(key);
        }
      } catch {
        // ignore storage failures in restricted contexts
      }
    },
    removeItem: (key: string) => {
      try {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      } catch {
        // ignore storage failures in restricted contexts
      }
    },
  };
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: createAdaptiveSessionStorage(),
      },
    })
  : null;
