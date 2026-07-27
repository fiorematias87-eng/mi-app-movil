import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

console.log('[supabase] env presence:', {
  VITE_SUPABASE_URL: SUPABASE_URL ? 'OK' : 'undefined',
  VITE_SUPABASE_ANON_KEY: SUPABASE_ANON_KEY ? 'OK' : 'undefined',
});

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('[supabase] Faltan las variables de entorno VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Verifica la configuración en Render/Vite.');
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: {
    headers: {
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      apikey: SUPABASE_ANON_KEY,
    },
  },
});
