const store = require('./store.service');

function upsertUser(telegramUser) {
  if (!telegramUser || !telegramUser.id) return null;

  const userData = {
    id: telegramUser.id,
    isBot: Boolean(telegramUser.is_bot),
    firstName: telegramUser.first_name || '',
    lastName: telegramUser.last_name || '',
    username: telegramUser.username || '',
    languageCode: telegramUser.language_code || '',
    lastSeenAt: new Date().toISOString(),
  };

  store.update('users', (payload) => {
    payload.users = payload.users || {};
    payload.users[String(telegramUser.id)] = {
      joinedAt: payload.users[String(telegramUser.id)]?.joinedAt || new Date().toISOString(),
      ...payload.users[String(telegramUser.id)],
      ...userData,
    };
    return payload;
  });

  return userData;
}

function getUser(userId) {
  const users = store.read('users').users || {};
  return users[String(userId)] || null;
}

function getUserCount() {
  return Object.keys(store.read('users').users || {}).length;
}

module.exports = { upsertUser, getUser, getUserCount };
