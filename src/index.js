const { Telegraf } = require('telegraf');
const config = require('./config');
const store = require('./services/store.service');
const settingsService = require('./services/settings.service');
const userService = require('./services/user.service');
const contentService = require('./services/content.service');
const stateService = require('./services/state.service');
const { ensureSubscribed, getMissingChannels, getSubscriptionReport, requireAdmin, requireOwner } = require('./middleware/permissions');
const {
  escapeHtml,
  parseCsv,
  normalizeYesNo,
  formatContentCaption,
  formatContentShort,
  formatAdminList,
  formatChannelList,
} = require('./utils/formatters');
const {
  mainMenuKeyboard,
  subscriptionKeyboard,
  adminPanelKeyboard,
  channelsKeyboard,
  adminManagementKeyboard,
  contentActionKeyboard,
  channelPostKeyboard,
  contentListKeyboard,
  genresKeyboard,
  publishChannelsKeyboard,
  postsKeyboard,
} = require('./utils/keyboards');

store.initStore();

const bot = new Telegraf(config.botToken);

async function answerCb(ctx, text = '') {
  try {
    await ctx.answerCbQuery(text || undefined);
  } catch (_) {}
}

async function safeEditOrReply(ctx, text, extra = {}) {
  try {
    if (ctx.updateType === 'callback_query') {
      return await ctx.editMessageText(text, { parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
    }
    return await ctx.reply(text, { parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
  } catch (_) {
    return await ctx.reply(text, { parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
  }
}

function isPrivate(ctx) {
  return ctx.chat?.type === 'private';
}

async function notifyOwner(message) {
  if (!config.logChatId) return;
  try {
    await bot.telegram.sendMessage(config.logChatId, message, { parse_mode: 'HTML' });
  } catch (_) {}
}

function getStartPayload(ctx) {
  const text = ctx.message?.text || '';
  const parts = text.split(' ');
  return parts.length > 1 ? parts.slice(1).join(' ').trim() : '';
}


function normalizeChannelInput(raw = '') {
  let value = String(raw || '').trim();
  if (!value) return '';

  value = value.replace(/^https?:\/\//i, '');
  value = value.replace(/^t\.me\//i, '');
  value = value.replace(/^telegram\.me\//i, '');
  value = value.replace(/^joinchat\//i, '+');
  value = value.replace(/^\/+/, '');

  if (value.startsWith('@')) return value;
  if (/^-100\d+$/.test(value)) return value;
  if (/^\d+$/.test(value)) return value;
  if (/^[A-Za-z0-9_]{5,}$/.test(value)) return `@${value}`;

  return value;
}

function humanizeTelegramError(error) {
  const message = String(error?.description || error?.response?.description || error?.message || 'Noma’lum xato');

  if (/chat not found/i.test(message)) {
    return 'Bot kanalni topolmadi. `@kanal_username`, `https://t.me/kanal_username`, `-100...` ID yoki kanaldan forward qilingan post yuboring. Shuningdek bot kanalga admin qilingan bo‘lishi kerak.';
  }

  if (/not enough rights/i.test(message) || /administrator rights/i.test(message)) {
    return 'Botda kanal uchun yetarli huquq yo‘q. Uni kanalga admin qiling va post yuborish hamda invite link yaratish huquqlarini bering.';
  }

  if (/invite/i.test(message)) {
    return 'Invite link olib bo‘lmadi. Kanal public bo‘lsin yoki botga invite link yaratish huquqi berilsin.';
  }

  return message;
}

async function showHome(ctx, customText = '') {
  const isAdmin = settingsService.isAdmin(ctx.from?.id);
  const text = customText ||
    `Assalomu alaykum, <b>${escapeHtml(ctx.from?.first_name || 'foydalanuvchi')}</b>!\n\n` +
    `Kerakli bo‘limni tanlang:`;

  return safeEditOrReply(ctx, text, { reply_markup: mainMenuKeyboard(isAdmin).reply_markup });
}

async function showAdminPanel(ctx) {
  if (!requireAdmin(ctx)) return ctx.reply('Bu bo‘lim faqat adminlar uchun.');
  return safeEditOrReply(
    ctx,
    '🛠 <b>Admin panel</b>\n\nKerakli bo‘limni tanlang:',
    { reply_markup: adminPanelKeyboard().reply_markup }
  );
}

async function showChannelsPanel(ctx) {
  const channels = settingsService.listChannels();
  return safeEditOrReply(
    ctx,
    `📡 <b>Kanallar</b>\n\n${formatChannelList(channels)}`,
    { reply_markup: channelsKeyboard(channels).reply_markup }
  );
}

async function showAdminsPanel(ctx) {
  const admins = settingsService.getAdmins();
  const adminEntries = admins.map((id) => ({ id, ...(userService.getUser(id) || {}) }));
  const canManage = !config.ownerOnlyAdminManagement || requireOwner(ctx);
  return safeEditOrReply(
    ctx,
    `👮 <b>Bot adminlari</b>

${formatAdminList(adminEntries)}

` +
      `${canManage ? 'Admin qo‘shish yoki o‘chirishni pastdagi tugmalar orqali qiling.' : 'Adminlarni boshqarish faqat owner uchun ochiq.'}`,
    { reply_markup: adminManagementKeyboard(canManage, adminEntries.filter((admin) => Number(admin.id) !== Number(config.ownerId))).reply_markup }
  );
}

async function showStats(ctx) {
  const stats = contentService.getStats();
  const users = userService.getUserCount();
  return safeEditOrReply(
    ctx,
    `📊 <b>Statistika</b>\n\n` +
      `👥 Foydalanuvchilar: <b>${users}</b>\n` +
      `🎞 Jami kontent: <b>${stats.total}</b>\n` +
      `🎬 Kinolar: <b>${stats.movies}</b>\n` +
      `📺 Seriallar: <b>${stats.serials}</b>\n` +
      `⭐ Top belgilangan: <b>${stats.topMarked}</b>\n` +
      `👁 Ko‘rishlar: <b>${stats.totalViews}</b>\n` +
      `⬇️ Yuklashlar: <b>${stats.totalDownloads}</b>`,
    { reply_markup: adminPanelKeyboard().reply_markup }
  );
}

async function promptForContent(ctx, type) {
  if (!requireAdmin(ctx)) return ctx.reply('Bu amal faqat adminlar uchun.');
  stateService.setState(ctx.from.id, { mode: 'add_content', step: 'media', draft: { type } });
  return safeEditOrReply(
    ctx,
    `${type === 'serial' ? '📺' : '🎬'} <b>${type === 'serial' ? 'Serial' : 'Kino'} qo‘shish</b>

1-bosqich: video yoki document yuboring.
Kino kodi saqlanganda avtomatik ravishda ketma-ket beriladi.

Bekor qilish uchun: /cancel`
  );
}

async function promptForAdmin(ctx) {
  if (config.ownerOnlyAdminManagement && !requireOwner(ctx)) {
    return ctx.reply('Admin boshqaruvi faqat owner uchun ochiq.');
  }
  stateService.setState(ctx.from.id, { mode: 'add_admin', step: 'await_user' });
  return safeEditOrReply(
    ctx,
    '👮 <b>Admin qo‘shish</b>\n\nAdmin qilinadigan foydalanuvchining ID raqamini yuboring yoki uning xabarini botga forward qiling.\n\nBekor qilish uchun: /cancel'
  );
}

async function promptForChannel(ctx) {
  stateService.setState(ctx.from.id, { mode: 'add_channel', step: 'await_channel' });
  return safeEditOrReply(
    ctx,
    '📡 <b>Kanal qo‘shish</b>\n\n<code>@channelusername</code> yoki <code>-100...</code> formatdagi kanal ID yuboring.\n\nBot o‘sha kanalga admin bo‘lishi kerak.\n\nBekor qilish uchun: /cancel'
  );
}

async function promptForSearch(ctx) {
  stateService.setState(ctx.from.id, { mode: 'search', step: 'await_query' });
  return safeEditOrReply(
    ctx,
    `🔎 <b>Kino qidirish</b>

Kino nomi, janri yoki <b>kino kodi</b>ni yuboring. Masalan: <code>interstellar</code>, <code>jangari</code> yoki <code>25</code>

<i>Kod yuborsangiz, kino darrov yuklab beriladi.</i>`
  );
}

async function showContentList(ctx, items, title, back = 'go_home') {
  if (!items.length) {
    return safeEditOrReply(ctx, `ℹ️ <b>${escapeHtml(title)}</b>\n\nHozircha natija topilmadi.`, { reply_markup: mainMenuKeyboard(settingsService.isAdmin(ctx.from?.id)).reply_markup });
  }
  const summary = items.slice(0, 10).map((item, index) => `${index + 1}. ${escapeHtml(formatContentShort(item))}`).join('\n');
  return safeEditOrReply(ctx, `📚 <b>${escapeHtml(title)}</b>\n\n${summary}\n\nPastdan birini tanlang:`, {
    reply_markup: contentListKeyboard(items, 'view', back).reply_markup,
  });
}

async function showContentDetails(ctx, id) {
  const item = contentService.getContentById(id);
  if (!item) return safeEditOrReply(ctx, 'Kontent topilmadi.');
  contentService.incrementView(item.id);
  const label = item.type === 'serial' ? '⬇️ Serialni yuklash' : '⬇️ Kinoni yuklash';
  return safeEditOrReply(ctx, formatContentCaption(item), { reply_markup: contentActionKeyboard(item.id, label).reply_markup });
}

async function sendContentToUser(ctx, item) {
  const caption = formatContentCaption(item, { includeDownloadHint: false });
  const extra = { caption, parse_mode: 'HTML' };
  if (item.fileKind === 'video') {
    await ctx.replyWithVideo(item.fileId, extra);
  } else {
    await ctx.replyWithDocument(item.fileId, extra);
  }
}

async function publishContentToChannel(item, channel) {
  const caption = formatContentCaption(item);
  const keyboard = channelPostKeyboard(config.botUsername, item.id, item.type === 'serial' ? '⬇️ Serialni yuklash' : '⬇️ Kinoni yuklash');
  const extra = { caption, parse_mode: 'HTML', reply_markup: keyboard.reply_markup };
  let message;
  if (item.fileKind === 'video') {
    message = await bot.telegram.sendVideo(channel.chatId, item.fileId, extra);
  } else {
    message = await bot.telegram.sendDocument(channel.chatId, item.fileId, extra);
  }
  contentService.addPublishedPost(item.id, {
    chatId: channel.chatId,
    title: channel.title || channel.username || String(channel.chatId),
    messageId: message.message_id,
    postedAt: new Date().toISOString(),
  });
  return message;
}

function buildDraftPreview(draft) {
  return (
    `${draft.type === 'serial' ? '📺' : '🎬'} <b>Preview</b>\n\n` +
    `Nomi: <b>${escapeHtml(draft.title || '-')}</b>\n` +
    `Yili: <b>${escapeHtml(draft.year || '-')}</b>\n` +
    `Davlat: <b>${escapeHtml(draft.country || '-')}</b>\n` +
    `Til: <b>${escapeHtml(draft.language || '-')}</b>\n` +
    `Janrlar: <b>${escapeHtml((draft.genres || []).join(', ') || '-')}</b>\n` +
    `Teglar: <b>${escapeHtml((draft.tags || []).join(', ') || '-')}</b>\n` +
    `Top: <b>${draft.isTop ? 'Ha' : 'Yo‘q'}</b>\n\n` +
    `Tavsif:\n${escapeHtml(draft.description || '-')}`
  );
}

async function finalizeDraftAndPublish(ctx, target) {
  const state = stateService.getState(ctx.from.id);
  if (!state || state.mode !== 'add_content') return safeEditOrReply(ctx, 'Draft topilmadi.');
  const channels = settingsService.listChannels().filter((channel) => channel.canPost !== false);
  const selected = target === 'all' ? channels : channels.filter((channel) => String(channel.chatId) === String(target));

  if (!selected.length) return safeEditOrReply(ctx, 'Post yuborish uchun kanal topilmadi.');

  const item = contentService.createContent({
    ...state.draft,
    createdBy: ctx.from.id,
  });

  const results = [];
  for (const channel of selected) {
    try {
      await publishContentToChannel(item, channel);
      results.push(`✅ ${channel.title || channel.username || channel.chatId}`);
    } catch (error) {
      results.push(`❌ ${channel.title || channel.username || channel.chatId} — ${escapeHtml(error.message)}`);
    }
  }

  stateService.clearState(ctx.from.id);
  return safeEditOrReply(
    ctx,
    `✅ <b>Kontent saqlandi va post qilindi</b>\n\nID: <code>${item.id}</code>\nKod: <code>${item.code || item.id}</code>\n${results.join('\n')}`,
    { reply_markup: adminPanelKeyboard().reply_markup }
  );
}

async function handleStart(ctx) {
  if (!isPrivate(ctx)) return;
  userService.upsertUser(ctx.from);

  const payload = getStartPayload(ctx);
  if (payload && payload.startsWith('get_')) {
    const id = Number(payload.replace('get_', ''));
    const item = contentService.getContentById(id);
    if (!item) return ctx.reply('Kontent topilmadi yoki o‘chirilgan.');
    const subscribed = await ensureSubscribed(ctx);
    if (!subscribed) return;
    contentService.incrementDownload(id);
    await ctx.reply('Yuklab olish tayyor ✅');
    return sendContentToUser(ctx, item);
  }

  const missing = await getMissingChannels(ctx, ctx.from.id);
  if (missing.length) {
    return ctx.reply(
      'Botdan foydalanishdan oldin quyidagi kanal(lar)ga obuna bo‘ling:',
      subscriptionKeyboard(missing)
    );
  }

  return showHome(ctx);
}

bot.start(handleStart);

bot.command('panel', async (ctx) => {
  userService.upsertUser(ctx.from);
  if (!requireAdmin(ctx)) return ctx.reply('Bu buyruq faqat adminlar uchun.');
  return showAdminPanel(ctx);
});

bot.command('cancel', async (ctx) => {
  stateService.clearState(ctx.from.id);
  return ctx.reply('Joriy amal bekor qilindi.', { reply_markup: mainMenuKeyboard(settingsService.isAdmin(ctx.from?.id)).reply_markup });
});

bot.command('help', async (ctx) => {
  return ctx.reply(
    'Asosiy buyruqlar:\n/start — botni ishga tushirish\n/panel — admin panel\n/cancel — joriy jarayonni bekor qilish\n/help — yordam'
  );
});

bot.action('check_subscription', async (ctx) => {
  await answerCb(ctx);

  let report = await getSubscriptionReport(ctx, ctx.from.id);
  if (report.missing.length) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    report = await getSubscriptionReport(ctx, ctx.from.id);
  }

  if (report.missing.length) {
    const missingTitles = report.missing.map((channel) => `• ${escapeHtml(channel.title || channel.username || String(channel.chatId))}`).join('\n');
    let text = `Hali barcha talab qilingan kanal(lar)ga obuna bo‘linmagan.\n\n${missingTitles}`;
    if (report.unverifiable.length) {
      text += '\n\n⚠️ Ba’zi kanallarni hozircha Telegram tomondan tekshirib bo‘lmadi, lekin ular sizni to‘xtatmayapti.';
    }
    return safeEditOrReply(ctx, text, { reply_markup: subscriptionKeyboard(report.missing).reply_markup });
  }

  return showHome(ctx, '✅ Obuna tasdiqlandi. Endi botdan foydalanishingiz mumkin.');
});

bot.action('go_home', async (ctx) => {
  await answerCb(ctx);
  stateService.clearState(ctx.from.id);
  return showHome(ctx);
});

bot.action('menu_search', async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  return promptForSearch(ctx);
});

bot.action('menu_top', async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  return showContentList(ctx, contentService.listTop(12), 'Top filmlar va trend kontentlar');
});

bot.action('menu_serials', async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  return showContentList(ctx, contentService.listByType('serial', 12), 'Seriallar ro‘yxati');
});

bot.action('menu_latest', async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  return showContentList(ctx, contentService.listLatest(12), 'Yangi qo‘shilganlar');
});

bot.action('menu_genres', async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  const genres = contentService.listGenres();
  if (!genres.length) return safeEditOrReply(ctx, 'Janrlar hali mavjud emas.', { reply_markup: mainMenuKeyboard(settingsService.isAdmin(ctx.from?.id)).reply_markup });
  return safeEditOrReply(ctx, '🎭 <b>Janrlar</b>\n\nKerakli janrni tanlang:', { reply_markup: genresKeyboard(genres).reply_markup });
});

bot.action(/^genre:(.+)$/, async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  const genre = decodeURIComponent(ctx.match[1]);
  const items = contentService.searchContent(genre);
  return showContentList(ctx, items, `${genre} janridagi kontentlar`);
});

bot.action(/^view:(\d+)$/, async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  return showContentDetails(ctx, Number(ctx.match[1]));
});

bot.action(/^download:(\d+)$/, async (ctx) => {
  await answerCb(ctx);
  const subscribed = await ensureSubscribed(ctx);
  if (!subscribed) return;
  const id = Number(ctx.match[1]);
  const item = contentService.getContentById(id);
  if (!item) return ctx.reply('Kontent topilmadi.');
  contentService.incrementDownload(id);
  await ctx.reply('Yuklab olish boshlandi ✅');
  return sendContentToUser(ctx, item);
});

bot.action('admin_panel', async (ctx) => {
  await answerCb(ctx);
  return showAdminPanel(ctx);
});

bot.action('admin_add_movie', async (ctx) => {
  await answerCb(ctx);
  return promptForContent(ctx, 'movie');
});

bot.action('admin_add_serial', async (ctx) => {
  await answerCb(ctx);
  return promptForContent(ctx, 'serial');
});

bot.action('admin_channels', async (ctx) => {
  await answerCb(ctx);
  return showChannelsPanel(ctx);
});

bot.action('admin_channel_add', async (ctx) => {
  await answerCb(ctx);
  return promptForChannel(ctx);
});

bot.action(/^admin_channel_remove:(.+)$/, async (ctx) => {
  await answerCb(ctx);
  if (!requireAdmin(ctx)) return ctx.reply('Bu amal faqat adminlar uchun.');
  settingsService.removeChannel(ctx.match[1]);
  return showChannelsPanel(ctx);
});

bot.action('admin_admins', async (ctx) => {
  await answerCb(ctx);
  return showAdminsPanel(ctx);
});

bot.action('admin_add_admin', async (ctx) => {
  await answerCb(ctx);
  return promptForAdmin(ctx);
});

bot.action(/^admin_remove_admin:(\d+)$/, async (ctx) => {
  await answerCb(ctx);
  if (config.ownerOnlyAdminManagement && !requireOwner(ctx)) {
    return ctx.reply('Admin o‘chirish faqat owner uchun ochiq.');
  }
  settingsService.removeAdmin(Number(ctx.match[1]));
  return showAdminsPanel(ctx);
});

bot.action('admin_stats', async (ctx) => {
  await answerCb(ctx);
  return showStats(ctx);
});

bot.action('admin_posts', async (ctx) => {
  await answerCb(ctx);
  if (!requireAdmin(ctx)) return ctx.reply('Bu bo‘lim faqat adminlar uchun.');
  const items = contentService.listLatest(8);
  if (!items.length) return safeEditOrReply(ctx, 'Qayta post qilish uchun kontent yo‘q.', { reply_markup: adminPanelKeyboard().reply_markup });
  return safeEditOrReply(ctx, '📤 <b>Qayta post qilish</b>\n\nKontentni tanlang:', { reply_markup: postsKeyboard(items).reply_markup });
});

bot.action(/^repost:(\d+)$/, async (ctx) => {
  await answerCb(ctx);
  if (!requireAdmin(ctx)) return ctx.reply('Bu amal faqat adminlar uchun.');
  const item = contentService.getContentById(Number(ctx.match[1]));
  if (!item) return ctx.reply('Kontent topilmadi.');
  const channels = settingsService.listChannels().filter((channel) => channel.canPost !== false);
  if (!channels.length) return ctx.reply('Post yuborish uchun kanal yo‘q.');
  stateService.setState(ctx.from.id, { mode: 'republish', itemId: item.id });
  return safeEditOrReply(ctx, `📤 <b>${escapeHtml(item.title)}</b>\n\nQaysi kanalga yuboray?`, { reply_markup: publishChannelsKeyboard(channels).reply_markup });
});

bot.action(/^publish_channel:(.+)$/, async (ctx) => {
  await answerCb(ctx);
  if (!requireAdmin(ctx)) return ctx.reply('Bu amal faqat adminlar uchun.');
  const state = stateService.getState(ctx.from.id);
  const target = ctx.match[1];

  if (state?.mode === 'add_content') {
    return finalizeDraftAndPublish(ctx, target);
  }

  if (state?.mode === 'republish') {
    const item = contentService.getContentById(state.itemId);
    if (!item) return safeEditOrReply(ctx, 'Kontent topilmadi.');
    const channels = settingsService.listChannels().filter((channel) => channel.canPost !== false);
    const selected = target === 'all' ? channels : channels.filter((channel) => String(channel.chatId) === String(target));
    const results = [];
    for (const channel of selected) {
      try {
        await publishContentToChannel(item, channel);
        results.push(`✅ ${channel.title || channel.username || channel.chatId}`);
      } catch (error) {
        results.push(`❌ ${channel.title || channel.username || channel.chatId} — ${escapeHtml(error.message)}`);
      }
    }
    stateService.clearState(ctx.from.id);
    return safeEditOrReply(ctx, `✅ <b>Qayta post yakunlandi</b>\n\n${results.join('\n')}`, { reply_markup: adminPanelKeyboard().reply_markup });
  }

  return safeEditOrReply(ctx, 'Jarayon topilmadi.');
});

bot.on(['text', 'message'], async (ctx, next) => {
  userService.upsertUser(ctx.from);
  return next();
});

bot.on(['video', 'document'], async (ctx) => {
  if (!isPrivate(ctx)) return;
  const state = stateService.getState(ctx.from.id);
  if (!state || state.mode !== 'add_content' || state.step !== 'media') return;
  if (!requireAdmin(ctx)) return;

  const fileKind = ctx.message.video ? 'video' : 'document';
  const fileId = ctx.message.video?.file_id || ctx.message.document?.file_id;
  if (!fileId) return ctx.reply('Fayl ID olinmadi, qayta urinib ko‘ring.');

  stateService.patchState(ctx.from.id, {
    step: 'title',
    draft: {
      ...state.draft,
      fileKind,
      fileId,
    },
  });

  return ctx.reply('✅ Fayl qabul qilindi.\n\n2-bosqich: kino/serial nomini yuboring.');
});

bot.on('text', async (ctx) => {
  if (!isPrivate(ctx)) return;
  const text = (ctx.message.text || '').trim();
  if (!text || text.startsWith('/')) return;

  const state = stateService.getState(ctx.from.id);
  if (!state) return;

  if (state.mode === 'search' && state.step === 'await_query') {
    stateService.clearState(ctx.from.id);

    const normalizedQuery = String(text || '').trim();
    const numericQuery = Number.parseInt(normalizedQuery, 10);
    const isCodeQuery = Number.isInteger(numericQuery) && String(numericQuery) === normalizedQuery;

    if (isCodeQuery) {
      const exactItem = contentService.getContentByCode(numericQuery);
      if (!exactItem) {
        return ctx.reply(`❌ <code>${escapeHtml(normalizedQuery)}</code> kodli kino topilmadi.`, { parse_mode: 'HTML' });
      }
      contentService.incrementDownload(exactItem.id);
      return sendContentToUser(ctx, exactItem);
    }

    const items = contentService.searchContent(normalizedQuery).slice(0, 12);
    return showContentList(ctx, items, `Qidiruv natijalari: ${normalizedQuery}`);
  }

  if (state.mode === 'add_admin' && state.step === 'await_user') {
    if (config.ownerOnlyAdminManagement && !requireOwner(ctx)) {
      stateService.clearState(ctx.from.id);
      return ctx.reply('Admin boshqaruvi faqat owner uchun.');
    }
    const adminId = Number(text);
    if (!Number.isInteger(adminId)) {
      return ctx.reply('Iltimos, to‘g‘ri user ID yuboring yoki user xabarini forward qiling.');
    }
    settingsService.addAdmin(adminId);
    stateService.clearState(ctx.from.id);
    const knownUser = userService.getUser(adminId);
    const usernameText = knownUser?.username ? ` (@${knownUser.username})` : '';
    return ctx.reply(`✅ <code>${adminId}</code>${usernameText} admin qilindi.`, { parse_mode: 'HTML' });
  }

  if (state.mode === 'add_channel' && state.step === 'await_channel') {
    if (!requireAdmin(ctx)) {
      stateService.clearState(ctx.from.id);
      return ctx.reply('Bu amal faqat adminlar uchun.');
    }

    try {
      const normalizedInput = normalizeChannelInput(text);
      const chat = await ctx.telegram.getChat(normalizedInput);
      const me = await ctx.telegram.getMe();

      let botMember;
      try {
        botMember = await ctx.telegram.getChatMember(chat.id, me.id);
        if (['left', 'kicked'].includes(botMember.status)) {
          return ctx.reply('Bot bu kanalga qo‘shilmagan. Avval botni kanalga admin qiling, keyin qayta urinib ko‘ring.');
        }
      } catch (_) {
        return ctx.reply('Bot bu kanalni tekshira olmadi. Odatda bu bot kanalga qo‘shilmaganida yoki admin bo‘lmaganda yuz beradi.');
      }

      if (!['administrator', 'creator'].includes(botMember.status)) {
        return ctx.reply('Majburiy obuna ishlashi uchun bot kanalga admin bo‘lishi kerak. Avval botni admin qiling, keyin kanalni qayta qo‘shing.');
      }

      const username = chat.username || '';
      let url = username ? `https://t.me/${username}` : '';
      if (!url) {
        try {
          url = await ctx.telegram.exportChatInviteLink(chat.id);
        } catch (_) {}
      }
      if (!url) {
        return ctx.reply('Kanal linkini olishning iloji bo‘lmadi. Private kanal bo‘lsa botga invite link yaratish huquqini bering, public kanal bo‘lsa username qo‘ying.');
      }
      settingsService.addChannel({
        chatId: chat.id,
        username,
        title: chat.title || username || String(chat.id),
        url,
        forceSubscribe: true,
        canPost: true,
        verifyMembers: true,
        addedBy: ctx.from.id,
      });
      stateService.clearState(ctx.from.id);
      return ctx.reply(`✅ Kanal saqlandi: <b>${escapeHtml(chat.title || username || String(chat.id))}</b>`, { parse_mode: 'HTML' });
    } catch (error) {
      return ctx.reply(`Kanalni qo‘shib bo‘lmadi: ${humanizeTelegramError(error)}`);
    }
  }

  if (state.mode === 'add_content') {
    if (!requireAdmin(ctx)) {
      stateService.clearState(ctx.from.id);
      return ctx.reply('Bu amal faqat adminlar uchun.');
    }

    const draft = state.draft || {};

    if (state.step === 'title') {
      stateService.patchState(ctx.from.id, { step: 'year', draft: { ...draft, title: text } });
      return ctx.reply('3-bosqich: yilini yuboring. Masalan: 2024.\nAgar noma’lum bo‘lsa `-` yuboring.');
    }

    if (state.step === 'year') {
      stateService.patchState(ctx.from.id, { step: 'description', draft: { ...draft, year: text === '-' ? '' : text } });
      return ctx.reply('4-bosqich: qisqa tavsif yuboring.');
    }

    if (state.step === 'description') {
      stateService.patchState(ctx.from.id, { step: 'genres', draft: { ...draft, description: text } });
      return ctx.reply('5-bosqich: janrlarni vergul bilan yozing.\nMasalan: Jangari, Drama, Sarguzasht');
    }

    if (state.step === 'genres') {
      stateService.patchState(ctx.from.id, { step: 'tags', draft: { ...draft, genres: parseCsv(text) } });
      return ctx.reply('6-bosqich: teglarni vergul bilan yozing.\nMasalan: marvel, hd, uzbek');
    }

    if (state.step === 'tags') {
      stateService.patchState(ctx.from.id, { step: 'country', draft: { ...draft, tags: parseCsv(text) } });
      return ctx.reply('7-bosqich: davlatni yozing. Masalan: AQSH');
    }

    if (state.step === 'country') {
      stateService.patchState(ctx.from.id, { step: 'language', draft: { ...draft, country: text } });
      return ctx.reply('8-bosqich: tilni yozing. Masalan: O‘zbekcha / Ruscha / Inglizcha');
    }

    if (state.step === 'language') {
      stateService.patchState(ctx.from.id, { step: 'isTop', draft: { ...draft, language: text } });
      return ctx.reply('9-bosqich: Top ro‘yxatga qo‘shilsinmi? `ha` yoki `yo‘q` yozing.');
    }

    if (state.step === 'isTop') {
      const isTop = normalizeYesNo(text);
      if (isTop === null) return ctx.reply('Iltimos, `ha` yoki `yo‘q` deb yozing.');
      const nextState = stateService.patchState(ctx.from.id, { step: 'publish', draft: { ...draft, isTop } });
      const channels = settingsService.listChannels().filter((channel) => channel.canPost !== false);
      if (!channels.length) {
        stateService.clearState(ctx.from.id);
        return ctx.reply('⚠️ Kontent saqlanmadi, chunki post yuborish uchun kanal yo‘q. Avval kanal qo‘shing.');
      }
      return ctx.reply(buildDraftPreview(nextState.draft), {
        parse_mode: 'HTML',
        reply_markup: publishChannelsKeyboard(channels).reply_markup,
      });
    }
  }
});

bot.on('message', async (ctx, next) => {
  const state = stateService.getState(ctx.from?.id);
  if (!state || state.mode !== 'add_channel' || state.step !== 'await_channel') return next();
  if (!requireAdmin(ctx)) return next();

  const forwardedChat = ctx.message?.forward_from_chat || ctx.message?.forward_origin?.chat;
  if (!forwardedChat?.id) return next();

  try {
    const me = await ctx.telegram.getMe();
    let botMember;
    try {
      botMember = await ctx.telegram.getChatMember(forwardedChat.id, me.id);
      if (['left', 'kicked'].includes(botMember.status)) {
        return ctx.reply('Bot bu kanalga qo‘shilmagan. Avval botni kanalga admin qiling, keyin forward qilib qayta yuboring.');
      }
    } catch (_) {
      return ctx.reply('Forward qilingan kanalni tekshirib bo‘lmadi. Bot kanalga admin qilinganini tekshirib ko‘ring.');
    }

    if (!['administrator', 'creator'].includes(botMember.status)) {
      return ctx.reply('Majburiy obuna ishlashi uchun bot kanalga admin bo‘lishi kerak. Avval botni admin qiling, keyin qayta urinib ko‘ring.');
    }

    const username = forwardedChat.username || '';
    let url = username ? `https://t.me/${username}` : '';
    if (!url) {
      try {
        url = await ctx.telegram.exportChatInviteLink(forwardedChat.id);
      } catch (_) {}
    }
    if (!url) {
      return ctx.reply('Forward qilingan kanal topildi, lekin linkni olib bo‘lmadi. Botga invite link yaratish huquqini bering yoki kanalga public username qo‘ying.');
    }

    settingsService.addChannel({
      chatId: forwardedChat.id,
      username,
      title: forwardedChat.title || username || String(forwardedChat.id),
      url,
      forceSubscribe: true,
      canPost: true,
      verifyMembers: true,
      addedBy: ctx.from.id,
    });
    stateService.clearState(ctx.from.id);
    return ctx.reply(`✅ Kanal saqlandi: <b>${escapeHtml(forwardedChat.title || username || String(forwardedChat.id))}</b>`, { parse_mode: 'HTML' });
  } catch (error) {
    return ctx.reply(`Kanalni qo‘shib bo‘lmadi: ${humanizeTelegramError(error)}`, { parse_mode: 'Markdown' });
  }
});

bot.on('message', async (ctx, next) => {
  const state = stateService.getState(ctx.from?.id);
  if (!state || state.mode !== 'add_admin' || state.step !== 'await_user') return next();
  if (config.ownerOnlyAdminManagement && !requireOwner(ctx)) return next();

  const forwardedUserId =
    ctx.message?.forward_from?.id ||
    ctx.message?.forward_origin?.sender_user?.id ||
    ctx.message?.reply_to_message?.from?.id;

  if (!forwardedUserId) return next();

  const forwardedUser =
    ctx.message?.forward_from ||
    ctx.message?.forward_origin?.sender_user ||
    ctx.message?.reply_to_message?.from;

  if (forwardedUser?.id) {
    userService.upsertUser(forwardedUser);
  }

  settingsService.addAdmin(Number(forwardedUserId));
  stateService.clearState(ctx.from.id);
  const usernameText = forwardedUser?.username ? ` (@${forwardedUser.username})` : '';
  return ctx.reply(`✅ <code>${forwardedUserId}</code>${usernameText} admin qilindi.`, { parse_mode: 'HTML' });
});

bot.use(async (ctx, next) => {
  try {
    return await next();
  } catch (error) {
    console.error('Middleware error:', error);
    await notifyOwner(`⚠️ <b>Bot xatoligi</b>\n<code>${escapeHtml(error.message)}</code>`);
    if (ctx.chat) {
      await ctx.reply('Xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.');
    }
  }
});

bot.catch(async (error, ctx) => {
  console.error('Bot catch error:', error);
  await notifyOwner(`💥 <b>Unhandled error</b>\n<code>${escapeHtml(error.message)}</code>`);
  try {
    await ctx.reply('Kutilmagan xatolik yuz berdi.');
  } catch (_) {}
});

(async () => {
  const me = await bot.telegram.getMe();
  if (!config.botUsername) {
    config.botUsername = me.username || '';
  }

  await bot.telegram.setMyCommands([
    { command: 'start', description: 'Botni ishga tushirish' },
    { command: 'panel', description: 'Admin panel' },
    { command: 'cancel', description: 'Joriy jarayonni bekor qilish' },
    { command: 'help', description: 'Yordam' },
  ]);

  await bot.launch();
  console.log('✅ Telegram movie bot started');
})();

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
