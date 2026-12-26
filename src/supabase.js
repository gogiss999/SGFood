import { createClient } from '@supabase/supabase-js'

// These are public client credentials. Database access is protected by Supabase RLS.
const SUPABASE_URL = 'https://bojvqfvdyojeuvpgqnkg.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_kat5QWMrqNauO9Qu8xNtsg_TjwboUwl'

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
})
