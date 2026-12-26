import { createClient } from '@supabase/supabase-js';

// These are public browser credentials (publishable key), not a service-role secret.
// They are safe to ship to the browser because every exposed table is protected by RLS.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://yfuzptsgvnfrxhttlfrq.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Drb83RijYwPfNzjqzJZdXw_sGVCo0kb';

export const supabase = createClient(supabaseUrl, supabaseKey);
