const router = require('express').Router();
const { sendLink } = require('../core/amToolkit');
const { logRequest } = require('../services/userService');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  const { email, cookie } = req.body || {};
  const userId = req.user?.userId || 'anonymous';
  const platform = req.user?.platform || 'web';

  if (!email || !EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: 'invalid_email' });
  }

  try {
    const result = await sendLink(email, cookie);
    await logRequest({ userId, platform, action: 'send_link', result });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      status: false,
      error: err.message
    });
  }
});

module.exports = router;