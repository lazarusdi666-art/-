// Telegram Bot Integration for Blade & Memory Barber Dossier
// Runs with zero dependencies on Node 24 native fetch!

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const WEB_APP_URL = process.env.WEB_APP_URL || 'http://localhost:3030';
const API_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

if (!BOT_TOKEN) {
  console.log('ℹ️ BOT_TOKEN не задан. Бот готов к подключению:');
  console.log('   Запуск с токеном: BOT_TOKEN="твой_токен" WEB_APP_URL="https://твой-домен.ngrok-free.app" node bot.js');
} else {
  startPolling();
}

async function tgRequest(method, payload = {}) {
  try {
    const res = await fetch(`${API_URL}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (e) {
    console.error(`Telegram API error on ${method}:`, e);
    return null;
  }
}

async function startPolling() {
  console.log('💈 Telegram-бот запущен в режиме Long Polling...');
  let offset = 0;

  while (true) {
    try {
      const updates = await tgRequest('getUpdates', { offset, timeout: 30 });
      if (updates && updates.ok && updates.result.length > 0) {
        for (const update of updates.result) {
          offset = update.update_id + 1;
          await handleUpdate(update);
        }
      }
    } catch (err) {
      console.error('Polling error:', err);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

async function handleUpdate(update) {
  const msg = update.message;
  if (!msg || !msg.text) return;

  const chatId = msg.chat.id;
  const text = msg.text.trim();
  const userName = msg.from.first_name || 'Бро';

  if (text.startsWith('/start')) {
    const welcomeText = 
      `💈 *Салют, ${userName}! Добро пожаловать в Blade & Memory.*\n\n` +
      `Это персональный бот и цифровая картотека барбера Макса «Бритва».\n\n` +
      `*Твои суперсилы:*\n` +
      `✂️ Твое личное досье (мастер всегда помнит форму, насадки и длину)\n` +
      `☕ Любимый кофе готов еще до того, как ты сядешь в кресло\n` +
      `📅 Запись в 2 тапа без лишних звонков и переписок\n` +
      `💬 Никаких неловких «напомни, о чем мы говорили в прошлый раз»`;

    await tgRequest('sendMessage', {
      chat_id: chatId,
      text: welcomeText,
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: '💈 Открыть приложение & Досье',
              web_app: { url: WEB_APP_URL }
            }
          ],
          [
            { text: '📝 Моя анкета', callback_data: 'profile' },
            { text: '⚡ Шпаргалка мастера', callback_data: 'cheat_sheet' }
          ]
        ]
      }
    });
  }
}

module.exports = { tgRequest };
