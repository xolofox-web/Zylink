const router = require('express').Router();
const { getStats } = require('../core/amToolkit');

router.get('/', async (_req, res) => {
  const result = await getStats();
  res.json(result);
});

module.exports = router;