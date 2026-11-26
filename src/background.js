importScripts("common.js");

const FEED_URL = "https://www.youtube.com/feeds/videos.xml?channel_id=";
const SYNC_ALARM = "bell-poll";
const UPLOAD_TTL = 4 * 60 * 60 * 1000;
const BATCH = 40;
const CONCURRENCY = 4;
const RETENTION = 60 * 24 * 60 * 60 * 1000;
const COOLDOWN = 30 * 60 * 1000;

async function readState() {
  const stored = await chrome.storage.local.get(null);
  return {
    channels: stored[Bell.STORAGE.channels] || {},
    items: stored[Bell.STORAGE.items] || {},
    notes: stored[Bell.STORAGE.notes] || {},
    read: stored[Bell.STORAGE.read] || {},
    settings: { ...Bell.DEFAULT_SETTINGS, ...(stored[Bell.STORAGE.settings] || {}) },
    meta: { ...Bell.DEFAULT_META, ...(stored[Bell.STORAGE.meta] || {}) },
    opens: stored[Bell.STORAGE.opens] || {},
  };
}

function writeState(patch) {
  return chrome.storage.local.set({
    ...(patch.channels && { [Bell.STORAGE.channels]: patch.channels }),
    ...(patch.items && { [Bell.STORAGE.items]: patch.items }),
    ...(patch.notes && { [Bell.STORAGE.notes]: patch.notes }),
    ...(patch.read && { [Bell.STORAGE.read]: patch.read }),
    ...(patch.settings && { [Bell.STORAGE.settings]: patch.settings }),
    ...(patch.meta && { [Bell.STORAGE.meta]: patch.meta }),
    ...(patch.opens && { [Bell.STORAGE.opens]: patch.opens }),
  });
}

async function seedIfNeeded(state) {
  if (state.meta.seeded) return state;
  const read = { ...state.read };
  for (const item of Object.values(state.items)) {
    read[`v:${item.videoId}`] = Date.now();
  }
  const meta = { ...state.meta, seeded: true };
  await writeState({ read, meta });
  return { ...state, read, meta };
}

function prune(state) {
  const cutoff = Date.now() - RETENTION;
  const items = {};
  for (const [id, item] of Object.entries(state.items)) {
    if (item.publishedAt >= cutoff) items[id] = item;
  }
  const read = {};
  for (const [id, timestamp] of Object.entries(state.read)) {
    if (timestamp >= cutoff) read[id] = timestamp;
  }
  const notes = {};
  for (const [id, note] of Object.entries(state.notes)) {
    if ((note.publishedAt || 0) >= cutoff) notes[id] = note;
  }
  return { ...state, items, read, notes };
}

async function mapLimit(list, limit, worker) {
  const queue = [...list];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const next = queue.shift();
      await worker(next);
    }
  });
  await Promise.all(runners);
}

async function fetchFeed(channelId) {
  const response = await fetch(FEED_URL + encodeURIComponent(channelId), {
    cache: "no-store",
    credentials: "omit",
  });
  if (response.status === 429 || response.status === 403) {
    const error = new Error(`rate limited (${response.status})`);
    error.rateLimited = true;
    throw error;
  }
  if (!response.ok) throw new Error(`feed ${response.status}`);
  return Bell.parseRss(await response.text());
}

async function refreshUploads({ force = false, limit = BATCH } = {}) {
  let state = await readState();
  if (!force && state.meta.cooldownUntil > Date.now()) return { skipped: "cooldown" };

  const now = Date.now();
  const channels = Object.values(state.channels)
    .filter((channel) => force || !channel.lastFetched || now - channel.lastFetched > UPLOAD_TTL)
    .sort((a, b) => (a.lastFetched || 0) - (b.lastFetched || 0))
    .slice(0, limit);

  if (!channels.length) return { fetched: 0 };

  const items = { ...state.items };
  const channelsById = { ...state.channels };
  const read = { ...state.read };
  let fetched = 0;
  let rateLimited = false;

  await mapLimit(channels, CONCURRENCY, async (channel) => {
    if (rateLimited) return;
    try {
      const entries = await fetchFeed(channel.id);
      fetched += entries.length;
      const record = channelsById[channel.id] || { id: channel.id, title: "" };
      const firstFetch = !record.lastFetched;
      channelsById[channel.id] = {
        ...record,
        lastFetched: Date.now(),
        lastError: "",
        lastVideoAt: Math.max(record.lastVideoAt || 0, ...entries.map((entry) => entry.publishedAt)),
      };
      for (const entry of entries) {
        const existing = items[entry.videoId];
        if (existing && existing.publishedAt === entry.publishedAt && existing.title === entry.title) continue;
        items[entry.videoId] = {
          videoId: entry.videoId,
          channelId: channel.id,
          channelTitle: record.title || channel.title || "",
          title: entry.title,
          publishedAt: entry.publishedAt,
          views: entry.views,
          shorts: entry.shorts,
        };
        if (firstFetch && entry.publishedAt < Date.now() - 60 * 60 * 1000) {
          read[`v:${entry.videoId}`] = Date.now();
        }
      }
    } catch (error) {
      if (error.rateLimited) {
        rateLimited = true;
        return;
      }
      const record = channelsById[channel.id] || { id: channel.id, title: "" };
      channelsById[channel.id] = { ...record, lastFetched: Date.now(), lastError: String(error.message || error) };
    }
  });

  state = prune({ ...state, items, channels: channelsById, read });
  state.meta = {
    ...state.meta,
    lastUploadsSync: Date.now(),
    cooldownUntil: rateLimited ? Date.now() + COOLDOWN : state.meta.cooldownUntil,
  };
  await writeState({ items: state.items, channels: state.channels, read: state.read, notes: state.notes, meta: state.meta });
  await updateBadge(state);
  return { fetched, rateLimited };
}

function badgeText(count) {
  if (!count) return "";
  return count > 99 ? "99+" : String(count);
}

async function updateBadge(state) {
  const composed = Bell.composeItems({ ...state, items: state.items, notes: state.notes });
  const recent = composed.filter((item) => item.unread && Date.now() - item.publishedAt < 14 * Bell.DAY);
  await chrome.action.setBadgeText({ text: badgeText(recent.length) });
  await chrome.action.setBadgeBackgroundColor({ color: "#3ea6ff" });
}

async function ingestChannels({ channels = [] }) {
  if (!channels.length) return { stored: 0 };
  const state = await readState();
  const merged = { ...state.channels };
  let added = 0;
  for (const channel of channels) {
    if (!channel.id) continue;
    const existing = merged[channel.id] || {};
    if (!merged[channel.id]) added += 1;
    merged[channel.id] = {
      ...existing,
      id: channel.id,
      title: channel.title || existing.title || "",
      avatar: channel.avatar || existing.avatar || "",
      handle: channel.handle || existing.handle || "",
    };
  }
  const meta = {
    ...state.meta,
    lastSubsSync: Date.now(),
    subscribed: Object.keys(merged).length,
  };
  await writeState({ channels: merged, meta });
  await updateBadge({ ...state, channels: merged, meta });
  if (added) refreshUploads({ limit: 80 }).catch(() => {});
  return { stored: Object.keys(merged).length, added };
}

async function ingestNotifications({ notes = [], readIds = [], channels = [] }) {
  const state = await readState();
  const stored = { ...state.notes };
  const read = { ...state.read };
  const channelsById = { ...state.channels };
  const firstSync = !state.meta.lastNotifSync;
  let added = 0;

  for (const note of notes) {
    if (!note.id) continue;
    if (!stored[note.id]) added += 1;
    const existing = stored[note.id];
    stored[note.id] = existing && existing.publishedAt ? { ...note, publishedAt: existing.publishedAt } : note;
    if (firstSync) read[note.id] = Date.now();
    if (note.channelId) {
      const channel = channelsById[note.channelId] || { id: note.channelId };
      channelsById[note.channelId] = {
        ...channel,
        title: channel.title || note.channelTitle || "",
        avatar: channel.avatar || note.avatar || "",
      };
    }
  }
  for (const id of readIds) read[id] = read[id] || Date.now();

  for (const channel of channels) {
    if (!channel.id) continue;
    const existing = channelsById[channel.id] || { id: channel.id };
    channelsById[channel.id] = {
      ...existing,
      title: existing.title || channel.title || "",
      avatar: channel.avatar || existing.avatar || "",
    };
  }

  const meta = {
    ...state.meta,
    lastNotifSync: Date.now(),
    subscribed: Object.keys(channelsById).length || state.meta.subscribed,
  };
  const next = { ...state, notes: stored, read, channels: channelsById, meta };
  await writeState({ notes: stored, read, channels: channelsById, meta });
  await updateBadge(next);
  return { added, total: Object.keys(stored).length };
}

async function markRead({ ids = [] }) {
  if (!ids.length) return { marked: 0 };
  const state = await readState();
  const read = { ...state.read };
  const now = Date.now();
  for (const id of ids) read[id] = now;
  await writeState({ read });
  await updateBadge({ ...state, read });
  return { marked: ids.length };
}

async function markSeen() {
  const state = await readState();
  const meta = { ...state.meta, lastSeen: Date.now() };
  await writeState({ meta });
  return { lastSeen: meta.lastSeen };
}

async function recordOpen({ channelId = "" } = {}) {
  if (!channelId) return { ok: false };
  const state = await readState();
  const opens = { ...state.opens };
  opens[channelId] = (opens[channelId] || 0) + 1;
  await writeState({ opens });
  return { opens: opens[channelId] };
}

async function markAllRead() {
  const state = await readState();
  const read = { ...state.read };
  const now = Date.now();
  for (const item of Object.values(state.items)) read[`v:${item.videoId}`] = now;
  for (const id of Object.keys(state.notes)) read[id] = now;
  await writeState({ read });
  await updateBadge({ ...state, read });
  return { marked: Object.keys(read).length };
}

async function setSettings({ patch = {} }) {
  const state = await readState();
  const settings = { ...state.settings, ...patch };
  await writeState({ settings });
  await updateBadge({ ...state, settings });
  return settings;
}

async function toggleMute({ channelId, muted }) {
  if (!channelId) return { muted: [] };
  const state = await readState();
  const current = new Set(state.settings.muted || []);
  if (muted) current.add(channelId);
  else current.delete(channelId);
  return setSettings({ patch: { muted: [...current] } });
}

async function snapshot() {
  let state = await readState();
  state = await seedIfNeeded(state);
  return {
    channels: state.channels,
    items: state.items,
    notes: state.notes,
    read: state.read,
    settings: state.settings,
    meta: state.meta,
    opens: state.opens,
    now: Date.now(),
  };
}

async function toggleOnActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id && /youtube\.com/.test(tab.url || "")) {
    chrome.tabs.sendMessage(tab.id, { type: "togglePanel" }).catch(() => {});
    return;
  }
  chrome.tabs.create({ url: "https://www.youtube.com/" });
}

const handlers = {
  snapshot,
  refreshUploads,
  ingestChannels,
  ingestNotifications,
  markRead,
  markAllRead,
  markSeen,
  recordOpen,
  setSettings,
  toggleMute,
  toggleOnActiveTab,
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = handlers[message && message.type];
  if (!handler) return false;
  handler(message.payload || message || {})
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: String(error && error.message ? error.message : error) }));
  return true;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(SYNC_ALARM, { periodInMinutes: 15, delayInMinutes: 1 });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create(SYNC_ALARM, { periodInMinutes: 15, delayInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) refreshUploads({ limit: BATCH });
});

chrome.action.onClicked.addListener(() => {
  toggleOnActiveTab();
});

refreshUploads({ limit: 20 }).catch(() => {});
