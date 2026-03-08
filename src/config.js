const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const dataDir = path.join(__dirname, '..', 'data');

function requireEnv(name, fallback = '') {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`${name} is required in .env`);
  }
  return value;
}

const config = {
  botToken: requireEnv('BOT_TOKEN'),
  ownerId: Number(requireEnv('OWNER_ID')),
  botUsername: (process.env.BOT_USERNAME || '').replace('@', ''),
  ownerOnlyAdminManagement: String(process.env.OWNER_ONLY_ADMIN_MANAGEMENT || 'true') === 'true',
  protectContent: String(process.env.PROTECT_CONTENT || 'true') === 'true',
  logChatId: process.env.LOG_CHAT_ID || '',
  dataDir,
};

if (!Number.isInteger(config.ownerId) || config.ownerId <= 0) {
  throw new Error('OWNER_ID must be a valid positive integer');
}

module.exports = config;
