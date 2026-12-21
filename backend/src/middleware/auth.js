const { supabase } = require('../services/supabase');

/**
 * Auth middleware — fleksibel.
 * - Jika ada Authorization: Bearer <token> => verifikasi session di DB.
 * - Jika tidak ada token, fallback ke x-user-id + x-platform (untuk bot internal).
 *   Endpoint tetap bisa membatasi dengan requireAuth jika perlu.
 */
async function auth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace('Bearer ', '').trim();
  const platform = req.headers['x-platform'] || 'web';
  const headerUserId = req.headers['x-user-id'];

  if (token) {
    const { data } = await supabase
      .from('user_sessions')
      .select('user_id, platform, expires_at')
      .eq('session_token', token)
      .maybeSingle();

    if (!data) {
      return res.status(401).json({ ok: false, error: 'invalid_session' });
    }
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      return res.status(401).json({ ok: false, error: 'session_expired' });
    }

    req.user = { userId: data.user_id, platform: data.platform || platform };
    return next();
  }

  req.user = {
    userId: headerUserId || 'anonymous',
    platform
  };
  next();
}

/**
 * Require admin/owner — pakai setelah auth.
 */
async function requireAdmin(req, res, next) {
  const userId = req.user?.userId;
  if (!userId || userId === 'anonymous') {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }

  const { data } = await supabase
    .from('admin_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (!data) {
    return res.status(403).json({ ok: false, error: 'forbidden' });
  }

  req.user.adminRole = data.role;
  next();
}

module.exports = { auth, requireAdmin };