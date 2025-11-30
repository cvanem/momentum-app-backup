// Create Supabase client only on the server. This file avoids static imports
// that would cause the Supabase client library or server keys to be bundled
// into client-side code if the module is accidentally imported from browser
// code. Client components should call app API routes instead (`src/lib/db.ts`).
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_KEY || '';

let supabase: any = null;
if (typeof window === 'undefined') {
  // Use require to avoid static ESM import pulling the library into client bundles
  // when this module is referenced from client-side code.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createClient } = require('@supabase/supabase-js');
  supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
}

export default supabase;
