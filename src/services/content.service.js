const store = require('./store.service');

function getAllContent() {
  return store.read('content').items || [];
}

function getContentById(id) {
  return getAllContent().find((item) => Number(item.id) === Number(id)) || null;
}

function getContentByCode(code) {
  return getAllContent().find((item) => Number(item.code || item.id) === Number(code)) || null;
}

function createContent(payload) {
  let createdItem = null;
  store.update('content', (content) => {
    content.lastId = Number(content.lastId || 0) + 1;
    createdItem = {
      id: content.lastId,
      code: content.lastId,
      views: 0,
      downloads: 0,
      isTop: false,
      publishedPosts: [],
      createdAt: new Date().toISOString(),
      ...payload,
    };
    content.items = content.items || [];
    content.items.unshift(createdItem);
    return content;
  });
  return createdItem;
}

function updateContent(id, updater) {
  let updatedItem = null;
  store.update('content', (content) => {
    content.items = (content.items || []).map((item) => {
      if (Number(item.id) !== Number(id)) return item;
      updatedItem = updater({ ...item, publishedPosts: [...(item.publishedPosts || [])] });
      return { ...updatedItem, updatedAt: new Date().toISOString() };
    });
    return content;
  });
  return updatedItem;
}

function incrementView(id) {
  return updateContent(id, (item) => ({ ...item, views: Number(item.views || 0) + 1 }));
}

function incrementDownload(id) {
  return updateContent(id, (item) => ({ ...item, downloads: Number(item.downloads || 0) + 1 }));
}

function addPublishedPost(id, post) {
  return updateContent(id, (item) => ({
    ...item,
    publishedPosts: [...(item.publishedPosts || []), post],
    publishedAt: new Date().toISOString(),
  }));
}

function searchContent(query, options = {}) {
  const normalized = String(query || '').trim().toLowerCase();
  const numericQuery = Number.parseInt(normalized, 10);
  const isNumericQuery = Number.isInteger(numericQuery) && String(numericQuery) === normalized;
  const type = options.type || null;
  let items = getAllContent();
  if (type) items = items.filter((item) => item.type === type);
  if (!normalized) return items;

  if (isNumericQuery) {
    return items
      .filter((item) => Number(item.code || item.id || 0) === numericQuery)
      .sort((a, b) => Number(b.code || b.id || 0) - Number(a.code || a.id || 0));
  }

  const ranked = items
    .map((item) => {
      const haystack = [
        item.title,
        item.description,
        ...(item.genres || []),
        ...(item.tags || []),
        item.country,
        item.language,
        item.year,
      ].filter(Boolean).join(' | ').toLowerCase();

      let score = 0;
      if (item.title && String(item.title).toLowerCase() === normalized) score += 250;
      if (item.title && String(item.title).toLowerCase().startsWith(normalized)) score += 140;
      if (item.title && String(item.title).toLowerCase().includes(normalized)) score += 100;
      if (haystack.includes(normalized)) score += 25;

      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || Number(b.item.code || b.item.id || 0) - Number(a.item.code || a.item.id || 0));

  return ranked.map((entry) => entry.item);
}

function listByType(type, limit = 10) {
  return getAllContent().filter((item) => item.type === type).slice(0, limit);
}

function listLatest(limit = 10) {
  return getAllContent().slice(0, limit);
}

function listTop(limit = 10) {
  return [...getAllContent()]
    .sort((a, b) => {
      const aScore = (a.isTop ? 1000000 : 0) + Number(a.downloads || 0) * 10 + Number(a.views || 0);
      const bScore = (b.isTop ? 1000000 : 0) + Number(b.downloads || 0) * 10 + Number(b.views || 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}

function listGenres(limit = 24) {
  const counter = new Map();
  for (const item of getAllContent()) {
    for (const genre of item.genres || []) {
      const key = genre.trim();
      if (!key) continue;
      counter.set(key, (counter.get(key) || 0) + 1);
    }
  }
  return [...counter.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([genre]) => genre);
}

function getStats() {
  const items = getAllContent();
  return {
    total: items.length,
    movies: items.filter((item) => item.type === 'movie').length,
    serials: items.filter((item) => item.type === 'serial').length,
    topMarked: items.filter((item) => item.isTop).length,
    totalViews: items.reduce((acc, item) => acc + Number(item.views || 0), 0),
    totalDownloads: items.reduce((acc, item) => acc + Number(item.downloads || 0), 0),
  };
}

module.exports = {
  getAllContent,
  getContentById,
  getContentByCode,
  createContent,
  updateContent,
  incrementView,
  incrementDownload,
  addPublishedPost,
  searchContent,
  listByType,
  listLatest,
  listTop,
  listGenres,
  getStats,
};
