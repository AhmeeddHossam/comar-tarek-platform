const supabaseAdmin = require('../src/config/supabaseAdmin');

// Idempotent — creates the `avatars` Storage bucket if it doesn't already
// exist. Public read (avatar URLs are rendered directly in <img> tags with no
// auth), write/update/delete restricted to each user's own `{user_id}/*`
// path via the RLS policies in prisma/rls-policies.sql.
async function main() {
  const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
  if (listError) throw listError;

  if (buckets.some((b) => b.name === 'avatars')) {
    console.log('avatars bucket already exists — skipping.');
    return;
  }

  const { error } = await supabaseAdmin.storage.createBucket('avatars', {
    public: true,
    fileSizeLimit: '5MB',
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  });
  if (error) throw error;
  console.log('Created avatars bucket.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
