const { supabase } = require('../services/supabase');

function logger(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const userId = req.headers['x-user-id'] || null;
    const platform = req.headers['x-platform'] || 'web';

    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ` +
        `${res.statusCode} ${duration}ms uid=${userId || '-'} platform=${platform}`
    );

    // Simpan ke api_logs (fire & forget — jangan blokir request)
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      supabase
        .from('api_logs')
        .insert({
          method: req.method,
          path: req.originalUrl,
          status_code: res.statusCode,
          user_id: userId,
          platform,
          duration_ms: duration,
          ip: req.ip
        })
        .then(() => {})
        .catch(() => {});
    }
  });

  next();
}

module.exports = { logger };