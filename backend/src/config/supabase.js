import { createClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from './env.js';

export const supabaseAdmin = isSupabaseConfigured
  ? createClient(
      env.supabaseUrl,
      env.supabaseServiceRoleKey || env.supabaseAnonKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )
  : null;

export function createUserSupabaseClient(accessToken) {
  if (!isSupabaseConfigured) return null;
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
