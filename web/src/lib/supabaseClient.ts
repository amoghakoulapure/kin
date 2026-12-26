import { createClient, SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
let currentUrl: string | null = null;

/**
 * Initializes the singleton browser Supabase client using ONLY the public Project URL
 * and Publishable Key (`sb_publishable_...`). Never pass a service_role or secret key here.
 */
export function initSupabase(url?: string | null, publishableKey?: string | null): SupabaseClient | null {
  const resolvedUrl = (url || import.meta.env.VITE_SUPABASE_URL || '').trim();
  const resolvedKey = (publishableKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!resolvedUrl || !resolvedKey) return null;
  if (client && currentUrl === resolvedUrl) return client;
  currentUrl = resolvedUrl;
  client = createClient(resolvedUrl, resolvedKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  return initSupabase();
}
