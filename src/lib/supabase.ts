import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** New "publishable" keys (sb_publishable_...) often 401 on PostgREST; this app needs the legacy anon JWT (eyJ...). */
export const supabaseKeyLooksLegacyAnon = Boolean(anon?.startsWith('eyJ'))

export const supabaseConfigured = Boolean(url && anon)

if (import.meta.env.DEV && url && anon && !supabaseKeyLooksLegacyAnon) {
  console.warn(
    '[supabase] VITE_SUPABASE_ANON_KEY should be the legacy anon/public JWT (starts with eyJ). ' +
      'sb_publishable_ keys usually fail with 401 for this app. ' +
      'Supabase → Project Settings → API Keys → Legacy anon key.',
  )
}

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url!, anon!)
  : null
