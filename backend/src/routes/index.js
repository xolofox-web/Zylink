const router = require('express').Router();
const { rateLimit } = require('../middleware/rateLimit');
const { auth } = require('../middleware/auth');

router.use(rateLimit);

router.get('/health', require('./health'));
router.get('/stats', require('./stats'));
router.post('/send', auth, require('./send'));
router.post('/verify', auth, require('./verify'));
router.get('/history', auth, require('./history'));

// Webhook (tidak pakai auth — diverifikasi oleh secret masing-masing platform)
const webhook = require('./webhook');
router.post('/webhook/telegram', webhook.telegram);
router.post('/webhook/whatsapp', webhook.whatsapp);
router.get('/webhook/whatsapp', webhook.whatsappVerify);

module.exports = router;