import {createClient} from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// With no .env.local, the original single-computer demo remains usable.
export const supabase = url && key ? createClient(url, key) : null;
export const MEETING_ID = 'christmas-2026';
