const fs = require('fs');
const path = require('path');
const config = require('../config');

const FILES = {
  settings: path.join(config.dataDir, 'settings.json'),
  users: path.join(config.dataDir, 'users.json'),
  content: path.join(config.dataDir, 'content.json'),
};

function ensureDir() {
  fs.mkdirSync(config.dataDir, { recursive: true });
}

function defaultSettings() {
  return {
    ownerId: config.ownerId,
    admins: [config.ownerId],
    requiredChannels: [],
    createdAt: new Date().toISOString(),
  };
}

function defaultUsers() {
  return { users: {} };
}

function defaultContent() {
  return { lastId: 0, items: [] };
}

function defaultsForKey(key) {
  if (key === 'settings') return defaultSettings();
  if (key === 'users') return defaultUsers();
  if (key === 'content') return defaultContent();
  throw new Error(`Unknown store key: ${key}`);
}

function ensureFile(filePath, data) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  }
}

function initStore() {
  ensureDir();
  ensureFile(FILES.settings, defaultSettings());
  ensureFile(FILES.users, defaultUsers());
  ensureFile(FILES.content, defaultContent());
}

function read(key) {
  initStore();
  const filePath = FILES[key];
  const raw = fs.readFileSync(filePath, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (error) {
    const fallback = defaultsForKey(key);
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function write(key, value) {
  initStore();
  fs.writeFileSync(FILES[key], JSON.stringify(value, null, 2), 'utf8');
  return value;
}

function update(key, updater) {
  const current = read(key);
  const next = updater(structuredClone(current));
  return write(key, next);
}

module.exports = { initStore, read, write, update };
