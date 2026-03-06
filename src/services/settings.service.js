const store = require('./store.service');

function getSettings() {
  return store.read('settings');
}

function getAdmins() {
  return getSettings().admins || [];
}

function isAdmin(userId) {
  return getAdmins().includes(Number(userId));
}

function isOwner(userId) {
  return Number(userId) === Number(getSettings().ownerId);
}

function addAdmin(userId) {
  const normalized = Number(userId);
  if (!Number.isInteger(normalized)) throw new Error('Admin ID must be integer');

  return store.update('settings', (settings) => {
    settings.admins = Array.from(new Set([...(settings.admins || []), normalized]));
    settings.updatedAt = new Date().toISOString();
    return settings;
  });
}

function removeAdmin(userId) {
  const normalized = Number(userId);
  return store.update('settings', (settings) => {
    settings.admins = (settings.admins || []).filter((id) => Number(id) !== normalized || Number(id) === Number(settings.ownerId));
    settings.updatedAt = new Date().toISOString();
    return settings;
  });
}

function listChannels() {
  return getSettings().requiredChannels || [];
}

function getChannel(channelId) {
  const target = String(channelId);
  return listChannels().find((channel) => String(channel.chatId) == target || String(channel.username || '') == target.replace('@', '')) || null;
}

function addChannel(channel) {
  return store.update('settings', (settings) => {
    settings.requiredChannels = settings.requiredChannels || [];
    const existingIndex = settings.requiredChannels.findIndex(
      (item) => String(item.chatId) === String(channel.chatId) || ((item.username || '') && item.username === channel.username)
    );

    if (existingIndex >= 0) {
      settings.requiredChannels[existingIndex] = {
        ...settings.requiredChannels[existingIndex],
        ...channel,
        updatedAt: new Date().toISOString(),
      };
    } else {
      settings.requiredChannels.push({
        ...channel,
        forceSubscribe: channel.forceSubscribe ?? true,
        canPost: channel.canPost ?? true,
        createdAt: new Date().toISOString(),
      });
    }

    settings.updatedAt = new Date().toISOString();
    return settings;
  });
}

function removeChannel(channelId) {
  return store.update('settings', (settings) => {
    settings.requiredChannels = (settings.requiredChannels || []).filter(
      (channel) => String(channel.chatId) !== String(channelId) && String(channel.username || '') !== String(channelId).replace('@', '')
    );
    settings.updatedAt = new Date().toISOString();
    return settings;
  });
}

module.exports = {
  getSettings,
  getAdmins,
  isAdmin,
  isOwner,
  addAdmin,
  removeAdmin,
  listChannels,
  getChannel,
  addChannel,
  removeChannel,
};
