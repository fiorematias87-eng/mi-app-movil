import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
	// Log presence/absence but do not throw here so the app can surface a friendly error
	console.error('[supabaseClient] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY', {
		SUPABASE_URL: SUPABASE_URL ? 'OK' : 'undefined',
		SUPABASE_ANON_KEY: SUPABASE_ANON_KEY ? 'OK' : 'undefined',
	});
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
	global: {
		headers: {
			Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
			apikey: SUPABASE_ANON_KEY,
		},
	},
});

export default supabase;
