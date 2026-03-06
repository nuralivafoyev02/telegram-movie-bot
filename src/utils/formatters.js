function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseCsv(input) {
  return String(input || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeYesNo(input) {
  const text = String(input || '').trim().toLowerCase();
  if (['ha', 'xa', 'yes', 'y', '1', 'top', 'true'].includes(text)) return true;
  if (['yoq', "yo'q", 'no', 'n', '0', 'false'].includes(text)) return false;
  return null;
}

function formatContentCaption(item, { includeDownloadHint = true } = {}) {
  const icon = item.type === 'serial' ? '📺' : '🎬';
  const contentCode = item.code || item.id;
  const lines = [
    `${icon} <b>${escapeHtml(item.title || 'Nomsiz')}</b>`,
    contentCode ? `🆔 Kod: <code>${escapeHtml(contentCode)}</code>` : '',
    item.year ? `🗓 Yil: <b>${escapeHtml(item.year)}</b>` : '',
    item.country ? `🌍 Davlat: <b>${escapeHtml(item.country)}</b>` : '',
    item.language ? `🗣 Til: <b>${escapeHtml(item.language)}</b>` : '',
    item.genres?.length ? `🎭 Janr: <b>${escapeHtml(item.genres.join(', '))}</b>` : '',
    item.tags?.length ? `🏷 Teglar: <b>${escapeHtml(item.tags.map((tag) => `#${tag.replace(/\s+/g, '_')}`).join(' '))}</b>` : '',
    item.description ? `\n📝 ${escapeHtml(item.description)}` : '',
    `👁 Ko‘rishlar: <b>${escapeHtml(item.views)}</b> | ⬇️ Yuklamalar: <b>${escapeHtml(item.downloads)}</b> \n\n`,
    `Bot manzili: ${escapeHtml(process.env.BOT_USERNAME)}`,
    includeDownloadHint ? '\n⬇️ Pastdagi tugma orqali yuklab oling.' : '',
  ].filter(Boolean);
  return lines.join('\n');
}

function formatContentShort(item) {
  const icon = item.type === 'serial' ? '📺' : '🎬';
  const genres = item.genres?.length ? ` | ${item.genres.slice(0, 2).join(', ')}` : '';
  const contentCode = item.code || item.id;
  const codePart = contentCode ? ` [Kod: ${contentCode}]` : '';
  return `${icon} ${item.title}${item.year ? ` (${item.year})` : ''}${codePart}${genres}`;
}

function formatAdminList(admins = []) {
  if (!admins.length) return 'Adminlar hali yo‘q.';
  return admins.map((admin, index) => {
    const userId = admin?.id ?? admin;
    const username = admin?.username ? `@${admin.username}` : 'username aniqlanmagan';
    const name = [admin?.firstName, admin?.lastName].filter(Boolean).join(' ').trim();
    const namePart = name ? ` | ${escapeHtml(name)}` : '';
    return `${index + 1}. <code>${userId}</code> | <b>${escapeHtml(username)}</b>${namePart}`;
  }).join('\n');
}

function formatChannelList(channels = []) {
  if (!channels.length) return 'Majburiy obuna uchun kanal qo‘shilmagan.';
  return channels.map((channel, index) => {
    const name = channel.title || channel.username || channel.chatId;
    return `${index + 1}. <b>${escapeHtml(name)}</b>\n   ID: <code>${escapeHtml(channel.chatId)}</code>${channel.url ? `\n   Link: ${escapeHtml(channel.url)}` : ''}`;
  }).join('\n\n');
}

module.exports = {
  escapeHtml,
  parseCsv,
  normalizeYesNo,
  formatContentCaption,
  formatContentShort,
  formatAdminList,
  formatChannelList,
};
