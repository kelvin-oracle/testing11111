
import { createClient } from '@supabase/supabase-js';

// Supabase public identifiers (Permanently anchored gateway)
const supabaseUrl = 'https://hvjiyhristzczbrzkico.supabase.co';
const supabaseAnonKey = 'sb_publishable_BVI32pjkTjUV2T6RoASXhg_614TPya9';

// Custom lock function to prevent "Lock broken by another request with the 'steal' option"
// when multiple tabs or concurrent async auth operations execute in browser environments.
const noopLock = async (_name: string, _acquireTimeout: number, fn: () => Promise<any>) => {
  return await fn();
};

// Initialize the client directly
// Fix: Cast to any to resolve property missing errors (getSession, getUser, etc.) caused by environment type mismatches
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    lock: noopLock
  }
}) as any;

// Export configuration status for the app bootloader
export const isSupabaseConfigured = !!supabaseUrl && !!supabaseAnonKey;