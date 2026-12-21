const router = require('express').Router();
const { verifyLink } = require('../core/amToolkit');
const { logRequest } = require('../services/userService');

router.post('/', async (req, res) => {
  const { email, magicLink, cookie } = req.body || {};
  const userId = req.user?.userId || 'anonymous';
  const platform = req.user?.platform || 'web';

  if (!email || !magicLink) {
    return res
      .status(400)
      .json({ ok: false, error: 'email_and_magic_link_required' });
  }

  try {
    const result = await verifyLink(email, magicLink, cookie);
    await logRequest({ userId, platform, action: 'verify_link', result });
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, status: false, error: err.message });
  }
});

module.exports = router;