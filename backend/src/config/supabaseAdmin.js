const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

// Service-role client — server-side only. Never import this from anything
// that could end up bundled for a browser/mobile client. Used exclusively
// for admin-provisioned account creation (POST /api/admin/users) and
// related account management.
const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

module.exports = supabaseAdmin;
