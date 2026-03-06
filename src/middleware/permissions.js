const settingsService = require('../services/settings.service');
const { subscriptionKeyboard } = require('../utils/keyboards');

function isKnownVerificationError(error) {
  const message = String(error?.description || error?.response?.description || error?.message || '').toLowerCase();
  return (
    message.includes('chat not found') ||
    message.includes('user not found') ||
    message.includes('member list is inaccessible') ||
    message.includes('have no rights') ||
    message.includes('not enough rights') ||
    message.includes('administrator rights') ||
    message.includes('bot is not a member') ||
    message.includes('bot was kicked')
  );
}

function isSubscribedMember(member) {
  const status = member?.status;
  if (['creator', 'administrator', 'member'].includes(status)) return true;
  if (status === 'restricted') return member?.is_member !== false;
  return false;
}

async function inspectChannelSubscription(ctx, userId, channel) {
  try {
    const member = await ctx.telegram.getChatMember(channel.chatId, userId);
    return {
      channel,
      ok: isSubscribedMember(member),
      status: member?.status || 'unknown',
      unverifiable: false,
    };
  } catch (error) {
    return {
      channel,
      ok: false,
      status: 'unknown',
      unverifiable: isKnownVerificationError(error),
      error,
    };
  }
}

async function getSubscriptionReport(ctx, userId) {
  const channels = settingsService.listChannels().filter((channel) => channel.forceSubscribe !== false);
  if (!channels.length) return { allowed: true, missing: [], unverifiable: [] };

  const missing = [];
  const unverifiable = [];

  for (const channel of channels) {
    const result = await inspectChannelSubscription(ctx, userId, channel);
    if (result.ok) continue;
    if (result.unverifiable) {
      unverifiable.push(channel);
      continue;
    }
    missing.push(channel);
  }

  return {
    allowed: missing.length === 0,
    missing,
    unverifiable,
  };
}

async function getMissingChannels(ctx, userId) {
  const report = await getSubscriptionReport(ctx, userId);
  return report.missing;
}

async function ensureSubscribed(ctx) {
  const userId = ctx.from?.id;
  if (!userId) return false;

  const report = await getSubscriptionReport(ctx, userId);
  if (report.allowed) return true;

  let text = 'Davom etish uchun quyidagi kanal(lar)ga obuna bo‘ling, so‘ng "✅ Tekshirish" tugmasini bosing.';
  if (report.unverifiable.length) {
    text += '\n\n⚠️ Ba’zi kanallarni Telegram tomondan tekshirib bo‘lmadi. Bot faqat aniq obuna bo‘lmagan kanallarni qayta so‘raydi.';
  }

  await ctx.reply(text, subscriptionKeyboard(report.missing.length ? report.missing : report.unverifiable));
  return false;
}

function requireAdmin(ctx) {
  return settingsService.isAdmin(ctx.from?.id);
}

function requireOwner(ctx) {
  return settingsService.isOwner(ctx.from?.id);
}

module.exports = {
  getMissingChannels,
  getSubscriptionReport,
  ensureSubscribed,
  requireAdmin,
  requireOwner,
};
