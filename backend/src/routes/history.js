const router = require('express').Router();
const { getUserHistory } = require('../services/userService');

router.get('/', async (req, res) => {
  const userId = req.user?.userId;
  if (!userId || userId === 'anonymous') {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }

  const limit = Math.min(Number(req.query.limit) || 50, 200);

  try {
    const history = await getUserHistory(userId, limit);
    res.json({ ok: true, history });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;