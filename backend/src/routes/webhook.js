const { sendLink, verifyLink, getStats } = require('../core/amToolkit');
const { logRequest, getUserHistory, ensureUser } = require('../services/userService');

/**
 * Webhook Telegram — jika memakai mode webhook.
 * Request body adalah Update dari Telegram Bot API.
 * Handler ini meneruskan command ke core toolkit.
 */
async function telegram(req, res) {
  // Verifikasi secret header (opsional tapi disarankan)
  const secret = req.headers['x-telegram-bot-api-secret-token'];
  if (
    process.env.TELEGRAM_WEBHOOK_SECRET &&
    secret !== process.env.TELEGRAM_WEBHOOK_SECRET
  ) {
    return res.status(401).json({ ok: false, error: 'invalid_secret' });
  }

  const update = req.body || {};
  const message = update.message || update.edited_message;
  if (!message || !message.text) return res.sendStatus(200);

  const chatId = message.chat.id;
  const fromId = message.from.id;
  const username = message.from.username || String(fromId);
  const userId = `tg:${fromId}`;
  const text = message.text.trim();

  await ensureUser({ userId, username, platform: 'telegram' });

  const reply = async (body) => {
    await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: body,
          parse_mode: 'Markdown'
        })
      }
    );
  };

  try {
    if (text === '/start' || text === '/menu') {
      return reply(
        `*AM Prem Toolkit*\nCreator: IzzXd\n\nCommands:\n/stats\n/send <email>\n/verify <email> <magic_link>\n/ping\n/history`
      );
    }
    if (text === '/stats') {
      const data = await getStats();
      return reply('```json\n' + JSON.stringify(data, null, 2) + '\n```');
    }
    if (text === '/ping') {
      return reply('🏓 Pong! Bot & backend aktif.');
    }
    if (text === '/history') {
      const history = await getUserHistory(userId, 10);
      const lines = history
        .map(
          (h) =>
            `• ${h.action} — ${h.status ? '✅' : '❌'} — ${
              h.processing_ms || '-'
            }ms`
        )
        .join('\n');
      return reply(lines || '📭 Belum ada riwayat.');
    }
    if (text.startsWith('/send ')) {
      const email = text.split(' ')[1];
      if (!email) return reply('Format: /send <email>');
      const result = await sendLink(email);
      await logRequest({
        userId,
        platform: 'telegram',
        action: 'send_link',
        result
      });
      return reply(
        result.status
          ? `✅ *Berhasil*\n${JSON.stringify(result, null, 2)}`
          : `❌ *Gagal*: ${result.error}`
      );
    }
    if (text.startsWith('/verify ')) {
      const parts = text.split(' ');
      if (parts.length < 3)
        return reply('Format: /verify <email> <magic_link>');
      const result = await verifyLink(parts[1], parts[2]);
      await logRequest({
        userId,
        platform: 'telegram',
        action: 'verify_link',
        result
      });
      return reply(
        result.status
          ? `✅ *Terverifikasi*\n${JSON.stringify(result, null, 2)}`
          : `❌ *Gagal*: ${result.error}`
      );
    }
  } catch (err) {
    console.error('[telegram webhook]', err);
  }

  res.sendStatus(200);
}

/**
 * Webhook WhatsApp — verifikasi GET + handler POST (Cloud API).
 */
async function whatsappVerify(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
}

async function whatsapp(req, res) {
  const entry = req.body?.entry?.[0];
  const value = entry?.changes?.[0]?.value;
  const message = value?.messages?.[0];

  if (message?.type === 'text') {
    const from = message.from;
    const body = message.text.body.trim();
    const userId = `wa:${from}`;

    await ensureUser({
      userId,
      username: from,
      platform: 'whatsapp'
    });

    const reply = async (text) => {
      await fetch(
        `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: from,
            type: 'text',
            text: { body: text }
          })
        }
      );
    };

    try {
      if (body === '.menu') {
        return reply(
          '*AM Prem Toolkit*\nCommands:\n.menu\n.stats\n.send <email>\n.verify <email> <magic_link>\n.ping\n.history'
        );
      }
      if (body === '.stats') {
        const data = await getStats();
        return reply(JSON.stringify(data, null, 2));
      }
      if (body === '.ping') {
        return reply('🏓 Pong! Bot & backend aktif.');
      }
      if (body === '.history') {
        const history = await getUserHistory(userId, 10);
        const lines = history
          .map(
            (h) =>
              `• ${h.action} — ${h.status ? '✅' : '❌'} — ${
                h.processing_ms || '-'
              }ms`
          )
          .join('\n');
        return reply(lines || '📭 Belum ada riwayat.');
      }
      if (body.startsWith('.send ')) {
        const email = body.split(' ')[1];
        if (!email) return reply('Format: .send <email>');
        const result = await sendLink(email);
        await logRequest({
          userId,
          platform: 'whatsapp',
          action: 'send_link',
          result
        });
        return reply(
          result.status
            ? `✅ Berhasil\n${JSON.stringify(result, null, 2)}`
            : `❌ Gagal: ${result.error}`
        );
      }
      if (body.startsWith('.verify ')) {
        const parts = body.split(' ');
        if (parts.length < 3)
          return reply('Format: .verify <email> <magic_link>');
        const result = await verifyLink(parts[1], parts[2]);
        await logRequest({
          userId,
          platform: 'whatsapp',
          action: 'verify_link',
          result
        });
        return reply(
          result.status
            ? `✅ Terverifikasi\n${JSON.stringify(result, null, 2)}`
            : `❌ Gagal: ${result.error}`
        );
      }
    } catch (err) {
      console.error('[whatsapp webhook]', err);
    }
  }

  res.sendStatus(200);
}

module.exports = { telegram, whatsapp, whatsappVerify };