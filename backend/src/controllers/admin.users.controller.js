const prisma = require('../config/db');
const supabaseAdmin = require('../config/supabaseAdmin');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

// The ONLY place client/admin accounts are ever created. No public
// registration endpoint exists anywhere in this API.
const create = asyncHandler(async (req, res) => {
  const { email, password, name, phone, role, tierId } = req.body;

  if (typeof email !== 'string' || !email.trim()) {
    throw new ApiError(400, 'email must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (typeof password !== 'string' || password.length < 6) {
    throw new ApiError(400, 'password must be at least 6 characters', 'VALIDATION_ERROR');
  }
  if (role !== undefined && role !== 'admin' && role !== 'client') {
    throw new ApiError(400, 'role must be "admin" or "client"', 'VALIDATION_ERROR');
  }
  if (role === 'client' && !tierId) {
    throw new ApiError(400, 'tierId is required for client accounts', 'VALIDATION_ERROR');
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    throw new ApiError(400, error.message, 'SUPABASE_AUTH_ERROR');
  }

  try {
    const profile = await prisma.profile.create({
      data: {
        id: data.user.id,
        role: role || 'client',
        tierId: role === 'admin' ? null : tierId,
        name,
        phone,
      },
      include: { tier: true },
    });
    res.status(201).json({ ...profile, email: data.user.email });
  } catch (err) {
    // Roll back the auth user if profile creation fails, so we never end up
    // with an orphaned Supabase Auth account with no matching profile.
    await supabaseAdmin.auth.admin.deleteUser(data.user.id);
    throw err;
  }
});

// `profiles` has no email column (it lives only in Supabase Auth's
// auth.users), so list/getById merge it in from there for display purposes.
async function emailMap() {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new ApiError(502, `Supabase Auth lookup failed: ${error.message}`, 'SUPABASE_AUTH_ERROR');
  return new Map(data.users.map((u) => [u.id, u.email]));
}

const list = asyncHandler(async (req, res) => {
  const [users, emails] = await Promise.all([
    prisma.profile.findMany({ include: { tier: true }, orderBy: { createdAt: 'desc' } }),
    emailMap(),
  ]);
  res.json(users.map((u) => ({ ...u, email: emails.get(u.id) || null })));
});

const getById = asyncHandler(async (req, res) => {
  const profile = await prisma.profile.findUnique({
    where: { id: req.params.id },
    include: { tier: true },
  });
  if (!profile) throw new ApiError(404, 'User not found', 'NOT_FOUND');
  const { data } = await supabaseAdmin.auth.admin.getUserById(profile.id);
  res.json({ ...profile, email: data?.user?.email || null });
});

const update = asyncHandler(async (req, res) => {
  const { name, phone, tierId, isActive } = req.body;
  const profile = await prisma.profile.update({
    where: { id: req.params.id },
    data: { name, phone, tierId, isActive },
    include: { tier: true },
  });
  res.json(profile);
});

// Soft-deactivate only — auth middleware already rejects any profile with
// isActive=false, so this is enough to immediately cut off access without
// destroying the account or its history.
const remove = asyncHandler(async (req, res) => {
  await prisma.profile.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.status(204).send();
});

// Read-only: the admin never writes progress data, only reviews it —
// clients log their own via /api/client/progress.
const progressForUser = asyncHandler(async (req, res) => {
  const client = await prisma.profile.findUnique({ where: { id: req.params.id } });
  if (!client) throw new ApiError(404, 'User not found', 'NOT_FOUND');
  const logs = await prisma.progressLog.findMany({
    where: { clientId: req.params.id },
    orderBy: { loggedAt: 'desc' },
  });
  res.json(logs);
});

module.exports = { create, list, getById, update, remove, progressForUser };
