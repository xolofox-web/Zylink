const router = require('express').Router();

router.get('/', (_req, res) => {
  res.json({
    ok: true,
    status: true,
    service: 'am-prem-toolkit-backend',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

module.exports = router;