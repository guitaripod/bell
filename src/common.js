var Bell = (() => {
  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const WEEK = 7 * DAY;
  const MONTH = 30 * DAY;

  const STORAGE = {
    channels: "bell:channels",
    items: "bell:items",
    notes: "bell:notes",
    read: "bell:read",
    settings: "bell:settings",
    meta: "bell:meta",
    opens: "bell:opens",
  };

  const DEFAULT_SETTINGS = {
    hideShorts: true,
    unreadOnly: false,
    compact: false,
    watchedOnly: false,
    muted: [],
  };

  const DEFAULT_META = {
    lastSubsSync: 0,
    lastUploadsSync: 0,
    lastNotifSync: 0,
    lastSeen: 0,
    seeded: false,
    cooldownUntil: 0,
    subscribed: 0,
  };

  function decodeEntities(text) {
    return text
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  }

  function clean(text) {
    return decodeEntities(String(text || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).trim();
  }

  function tag(block, name) {
    const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
    return match ? clean(match[1]) : "";
  }

  function attribute(block, name, key) {
    const match = block.match(new RegExp(`<${name}[^>]*\\s${key}="([^"]*)"`));
    return match ? clean(match[1]) : "";
  }

  function parseRss(xml) {
    const blocks = String(xml || "").split("<entry>").slice(1);
    const entries = [];
    for (const block of blocks) {
      const videoId = tag(block, "yt:videoId");
      if (!videoId) continue;
      const published = tag(block, "published");
      const link = attribute(block, "link", "href");
      const views = Number(attribute(block, "media:statistics", "views")) || 0;
      entries.push({
        videoId,
        title: tag(block, "media:title") || tag(block, "title"),
        publishedAt: Date.parse(published) || Date.now(),
        thumbnail: attribute(block, "media:thumbnail", "url"),
        views,
        shorts: /\/shorts\//.test(link),
      });
    }
    return entries;
  }

  function parseRelativeTime(text) {
    const match = String(text || "")
      .toLowerCase()
      .match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
    if (!match) return 0;
    const value = Number(match[1]);
    const unit = match[2];
    const factor = {
      second: 1000,
      minute: MINUTE,
      hour: HOUR,
      day: DAY,
      week: WEEK,
      month: MONTH,
      year: 365 * DAY,
    }[unit];
    return value * factor;
  }

  function relativeTime(timestamp, now = Date.now()) {
    const delta = Math.max(0, now - timestamp);
    if (delta < MINUTE) return "just now";
    if (delta < HOUR) {
      const minutes = Math.round(delta / MINUTE);
      return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    }
    if (delta < DAY) {
      const hours = Math.round(delta / HOUR);
      return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    }
    if (delta < WEEK) {
      const days = Math.round(delta / DAY);
      return `${days} day${days === 1 ? "" : "s"} ago`;
    }
    if (delta < MONTH) {
      const weeks = Math.round(delta / WEEK);
      return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
    }
    const months = Math.round(delta / MONTH);
    return `${months} month${months === 1 ? "" : "s"} ago`;
  }

  function compactNumber(value) {
    const number = Number(value) || 0;
    if (number < 1000) return String(number);
    if (number < 1e6) return `${(number / 1000).toFixed(number < 1e4 ? 1 : 0)}K`;
    if (number < 1e9) return `${(number / 1e6).toFixed(number < 1e7 ? 1 : 0)}M`;
    return `${(number / 1e9).toFixed(1)}B`;
  }

  function viewText(views) {
    return views ? `${compactNumber(views)} views` : "";
  }

  function startOfDay(timestamp) {
    const date = new Date(timestamp);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  }

  function groupLabel(timestamp, now = Date.now()) {
    const today = startOfDay(now);
    const day = startOfDay(timestamp);
    if (day === today) return "Today";
    if (day === today - DAY) return "Yesterday";
    if (day >= today - 6 * DAY) {
      return new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(timestamp);
    }
    return "Earlier";
  }

  function colourFor(seed) {
    let hash = 0;
    for (let index = 0; index < seed.length; index += 1) {
      hash = (hash * 31 + seed.charCodeAt(index)) | 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue} 42% 38%)`;
  }

  function initialOf(title) {
    return (String(title || "?").trim()[0] || "?").toUpperCase();
  }

  function videoUrl(videoId) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  }

  function composeItems({ items = {}, notes = {}, channels = {}, read = {}, settings = {} }) {
    const muted = new Set(settings.muted || []);
    const merged = new Map();

    for (const item of Object.values(items)) {
      const channel = channels[item.channelId] || {};
      merged.set(item.videoId, {
        id: `v:${item.videoId}`,
        videoId: item.videoId,
        kind: "upload",
        channelId: item.channelId,
        channelTitle: channel.title || item.channelTitle || "",
        avatar: channel.avatar || "",
        title: item.title,
        publishedAt: item.publishedAt,
        views: item.views || 0,
        shorts: Boolean(item.shorts),
        live: false,
        url: videoUrl(item.videoId),
        thumbnail: "",
        note: "",
      });
    }

    for (const note of Object.values(notes)) {
      const channel = channels[note.channelId] || {};
      if (note.videoId && merged.has(note.videoId)) {
        const item = merged.get(note.videoId);
        if (note.context) item.note = note.context;
        item.kind = note.kind === "live" ? "live" : item.kind;
        item.live = item.live || note.kind === "live";
        continue;
      }
      merged.set(note.id, {
        id: note.id,
        videoId: note.videoId || "",
        kind: note.kind || "reply",
        channelId: note.channelId || "",
        channelTitle: channel.title || note.channelTitle || "YouTube",
        avatar: channel.avatar || note.avatar || "",
        title: note.title || note.text || "",
        publishedAt: note.publishedAt,
        views: 0,
        shorts: false,
        live: note.kind === "live",
        url: note.url || (note.videoId ? videoUrl(note.videoId) : "https://www.youtube.com/"),
        thumbnail: note.thumbnail || "",
        note: note.context || "",
      });
    }

    return [...merged.values()]
      .filter((item) => !muted.has(item.channelId))
      .filter((item) => item.publishedAt > 0)
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .map((item) => ({ ...item, unread: !read[item.id] }));
  }

  function unreadCount(items) {
    return items.filter((item) => item.unread).length;
  }

  function findKey(node, key, found = []) {
    if (!node || typeof node !== "object") return found;
    if (Array.isArray(node)) {
      for (const entry of node) findKey(entry, key, found);
      return found;
    }
    for (const [name, value] of Object.entries(node)) {
      if (name === key) found.push(value);
      else if (value && typeof value === "object") findKey(value, key, found);
    }
    return found;
  }

  function runsText(value) {
    if (!value) return "";
    if (typeof value === "string") return value;
    if (value.simpleText) return value.simpleText;
    if (Array.isArray(value.runs)) return value.runs.map((run) => run.text || "").join("");
    return "";
  }

  return {
    MINUTE,
    HOUR,
    DAY,
    WEEK,
    MONTH,
    STORAGE,
    DEFAULT_SETTINGS,
    DEFAULT_META,
    decodeEntities,
    parseRss,
    parseRelativeTime,
    relativeTime,
    compactNumber,
    viewText,
    groupLabel,
    colourFor,
    initialOf,
    videoUrl,
    composeItems,
    unreadCount,
    findKey,
    runsText,
  };
})();
