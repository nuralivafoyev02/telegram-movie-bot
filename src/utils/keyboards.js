const { Markup } = require('telegraf');

function mainMenuKeyboard(isAdmin = false) {
  const rows = [
    [Markup.button.callback('🎬 Kino qidirish', 'menu_search'), Markup.button.callback('🔥 Top filmlar', 'menu_top')],
    [Markup.button.callback('📺 Seriallar', 'menu_serials'), Markup.button.callback('🆕 Yangi qo‘shilganlar', 'menu_latest')],
    [Markup.button.callback('🎭 Janrlar', 'menu_genres')],
  ];
  if (isAdmin) rows.push([Markup.button.callback('🛠 Admin panel', 'admin_panel')]);
  return Markup.inlineKeyboard(rows);
}

function subscriptionKeyboard(channels = []) {
  const buttons = channels.map((channel) => [Markup.button.url(`📢 ${channel.title || channel.username || channel.chatId}`, channel.url)]);
  buttons.push([Markup.button.callback('✅ Tekshirish', 'check_subscription')]);
  return Markup.inlineKeyboard(buttons);
}

function adminPanelKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🎬 Kino qo‘shish', 'admin_add_movie'), Markup.button.callback('📺 Serial qo‘shish', 'admin_add_serial')],
    [Markup.button.callback('📡 Kanallar', 'admin_channels'), Markup.button.callback('📤 Postlar', 'admin_posts')],
    [Markup.button.callback('👮 Adminlar', 'admin_admins'), Markup.button.callback('📊 Statistika', 'admin_stats')],
    [Markup.button.callback('🏠 Bosh menyu', 'go_home')],
  ]);
}

function channelsKeyboard(channels = []) {
  const rows = [[Markup.button.callback('➕ Kanal qo‘shish', 'admin_channel_add')]];
  for (const channel of channels.slice(0, 10)) {
    rows.push([Markup.button.callback(`❌ ${channel.title || channel.username || channel.chatId}`, `admin_channel_remove:${channel.chatId}`)]);
  }
  rows.push([Markup.button.callback('⬅️ Orqaga', 'admin_panel')]);
  return Markup.inlineKeyboard(rows);
}

function adminManagementKeyboard(canManageAdmins = false, admins = []) {
  const rows = [];
  if (canManageAdmins) {
    rows.push([Markup.button.callback('➕ Admin qo‘shish', 'admin_add_admin')]);
    for (const admin of admins.slice(0, 10)) {
      const adminId = admin?.id ?? admin;
      const label = admin?.username ? `❌ @${admin.username}` : `❌ Admin ${adminId}`;
      rows.push([Markup.button.callback(label.slice(0, 60), `admin_remove_admin:${adminId}`)]);
    }
  }
  rows.push([Markup.button.callback('⬅️ Orqaga', 'admin_panel')]);
  return Markup.inlineKeyboard(rows);
}

function contentActionKeyboard(contentId, label = '⬇️ Kinoni yuklash') {
  return Markup.inlineKeyboard([[Markup.button.callback(label, `download:${contentId}`)]]);
}

function channelPostKeyboard(botUsername, contentId, label = '⬇️ Kinoni yuklash') {
  const deepLink = `https://t.me/${String(botUsername).replace('@', '')}?start=get_${contentId}`;
  return Markup.inlineKeyboard([[Markup.button.url(label, deepLink)]]);
}

function contentListKeyboard(items = [], prefix = 'view', backCallback = 'go_home') {
  const rows = items.slice(0, 12).map((item) => [Markup.button.callback(`${item.type === 'serial' ? '📺' : '🎬'} ${item.title}`.slice(0, 60), `${prefix}:${item.id}`)]);
  rows.push([Markup.button.callback('⬅️ Orqaga', backCallback)]);
  return Markup.inlineKeyboard(rows);
}

function genresKeyboard(genres = []) {
  const rows = [];
  for (let i = 0; i < genres.length; i += 2) {
    const current = genres[i];
    const next = genres[i + 1];
    const row = [Markup.button.callback(`🎭 ${current}`, `genre:${encodeURIComponent(current)}`)];
    if (next) row.push(Markup.button.callback(`🎭 ${next}`, `genre:${encodeURIComponent(next)}`));
    rows.push(row);
  }
  rows.push([Markup.button.callback('⬅️ Orqaga', 'go_home')]);
  return Markup.inlineKeyboard(rows);
}

function publishChannelsKeyboard(channels = []) {
  const rows = channels.map((channel) => [Markup.button.callback(`📡 ${channel.title || channel.username || channel.chatId}`, `publish_channel:${channel.chatId}`)]);
  rows.push([Markup.button.callback('📨 Hammasiga yuborish', 'publish_channel:all')]);
  rows.push([Markup.button.callback('❌ Bekor qilish', 'go_home')]);
  return Markup.inlineKeyboard(rows);
}

function postsKeyboard(items = []) {
  const rows = items.slice(0, 8).map((item) => [Markup.button.callback(`📤 ${item.title}`.slice(0, 60), `repost:${item.id}`)]);
  rows.push([Markup.button.callback('⬅️ Orqaga', 'admin_panel')]);
  return Markup.inlineKeyboard(rows);
}

module.exports = {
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
};
