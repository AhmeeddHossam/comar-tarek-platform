const supabaseAdmin = require('../src/config/supabaseAdmin');

// Idempotent — creates the `progress-photos` Storage bucket if it doesn't
// already exist. PRIVATE (unlike the public `avatars` bucket) — a body
// progress photo is materially more sensitive than a profile picture, so
// read access is scoped to the owning client or an admin via the RLS
// policies in prisma/rls-policies.sql, never public.
async function main() {
  const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
  if (listError) throw listError;

  if (buckets.some((b) => b.name === 'progress-photos')) {
    console.log('progress-photos bucket already exists — skipping.');
    return;
  }

  const { error } = await supabaseAdmin.storage.createBucket('progress-photos', {
    public: false,
    fileSizeLimit: '5MB',
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  });
  if (error) throw error;
  console.log('Created progress-photos bucket.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
