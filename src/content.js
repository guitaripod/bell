(() => {
  if (window.__bellLoaded) return;
  window.__bellLoaded = true;

  const BRIDGE = "__bell_bridge";
  const SUBS_TTL = 12 * 60 * 60 * 1000;
  const NOTIF_TTL = 2 * 60 * 1000;
  const bridge = new Map();
  let bridgeSequence = 0;
  let snapshot = null;
  let syncing = false;
  let inflight = null;
  let badge = null;

  const host = document.createElement("div");
  host.id = "bell-host";
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = chrome.runtime.getURL("src/panel.css");
  shadow.appendChild(stylesheet);
  const mount = document.createElement("div");
  shadow.appendChild(mount);

  const pageStyle = document.createElement("style");
  pageStyle.textContent = `
    ytd-notification-topbar-button-renderer { position: relative !important; }
    ytd-notification-topbar-button-renderer #notification-count,
    ytd-notification-topbar-button-renderer yt-icon-badge { display: none !important; }
    #bell-count {
      position: absolute;
      right: 1px;
      bottom: 1px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 8px;
      background: #f00;
      color: #fff;
      font: 600 10.5px/16px "Roboto", Arial, sans-serif;
      text-align: center;
      letter-spacing: 0.01em;
      pointer-events: none;
      z-index: 1;
    }
  `;
  document.documentElement.appendChild(pageStyle);

  function send(type, payload = {}) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type, payload }, (reply) => {
          if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
          else resolve(reply || { ok: false, error: "no reply" });
        });
      } catch (error) {
        resolve({ ok: false, error: String(error) });
      }
    });
  }

  function bridgeCall(path, body) {
    return new Promise((resolve) => {
      bridgeSequence += 1;
      const id = `${Date.now()}-${bridgeSequence}`;
      const timer = setTimeout(() => {
        bridge.delete(id);
        resolve({ ok: false, error: "timeout" });
      }, 20000);
      bridge.set(id, (message) => {
        clearTimeout(timer);
        bridge.delete(id);
        resolve(message);
      });
      window.postMessage({ [BRIDGE]: "request", id, path, body: body || {} }, window.location.origin);
    });
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const message = event.data;
    if (!message || message[BRIDGE] !== true || !message.id) return;
    const handler = bridge.get(message.id);
    if (handler) handler(message);
  });

  function nextToken(data) {
    const items = Bell.findKey(data, "continuationItemRenderer");
    for (let index = items.length - 1; index >= 0; index -= 1) {
      const token = items[index] && items[index].continuationEndpoint && items[index].continuationEndpoint.continuationCommand
        ? items[index].continuationEndpoint.continuationCommand.token
        : "";
      if (token) return token;
    }
    return "";
  }

  function thumbUrl(node) {
    const thumbs = node && node.thumbnails ? node.thumbnails : [];
    return thumbs.length ? thumbs[thumbs.length - 1].url : "";
  }

  function channelFrom(renderer) {
    const navigation = renderer.navigationEndpoint || {};
    const id =
      renderer.channelId ||
      (navigation.browseEndpoint && navigation.browseEndpoint.browseId) ||
      "";
    if (!id || !id.startsWith("UC")) return null;
    return {
      id,
      title: Bell.runsText(renderer.title) || (renderer.title && renderer.title.simpleText) || "",
      avatar: thumbUrl(renderer.thumbnail),
    };
  }

  function initialDataFrom(html) {
    const marker = html.indexOf("ytInitialData");
    if (marker < 0) return null;
    const start = html.indexOf("{", marker);
    if (start < 0) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < html.length; index += 1) {
      const character = html[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === "{") depth += 1;
      else if (character === "}") {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(start, index + 1));
          } catch (error) {
            return null;
          }
        }
      }
    }
    return null;
  }

  async function subscriptionsFromPage() {
    try {
      const response = await fetch("/feed/channels", { credentials: "include", cache: "no-store" });
      if (!response.ok) return { channels: [], continuation: "" };
      const data = initialDataFrom(await response.text());
      if (!data) return { channels: [], continuation: "" };
      const found = new Map();
      for (const renderer of [...Bell.findKey(data, "channelRenderer"), ...Bell.findKey(data, "gridChannelRenderer")]) {
        const channel = channelFrom(renderer);
        if (channel) found.set(channel.id, channel);
      }
      return { channels: [...found.values()], continuation: nextToken(data) };
    } catch (error) {
      return { channels: [], continuation: "" };
    }
  }

  async function subscriptionsFromFeed() {
    try {
      const response = await fetch("/feed/subscriptions", { credentials: "include", cache: "no-store" });
      if (!response.ok) return { channels: [], continuation: "" };
      const data = initialDataFrom(await response.text());
      if (!data) return { channels: [], continuation: "" };
      const found = new Map();
      for (const renderer of Bell.findKey(data, "videoRenderer")) {
        const byline = renderer.shortBylineText && renderer.shortBylineText.runs;
        const owner = byline && byline[0] ? byline[0] : null;
        const browseId =
          owner && owner.navigationEndpoint && owner.navigationEndpoint.browseEndpoint
            ? owner.navigationEndpoint.browseEndpoint.browseId
            : "";
        if (!browseId || !browseId.startsWith("UC")) continue;
        found.set(browseId, {
          id: browseId,
          title: owner.text || "",
          avatar: thumbUrl(renderer.channelThumbnail),
        });
      }
      return { channels: [...found.values()], continuation: "" };
    } catch (error) {
      return { channels: [], continuation: "" };
    }
  }

  async function syncSubscriptions(force) {
    if (!snapshot) return { ok: false };
    if (!force && snapshot.meta.lastSubsSync && Date.now() - snapshot.meta.lastSubsSync < SUBS_TTL) {
      return { ok: true, skipped: true };
    }
    const channels = new Map();
    let continuation = "";

    for (let index = 0; index < 25; index += 1) {
      const response = await bridgeCall("browse", continuation ? { continuation } : { browseId: "FEchannels" });
      if (!response.ok || !response.data) break;
      for (const renderer of [...Bell.findKey(response.data, "channelRenderer"), ...Bell.findKey(response.data, "gridChannelRenderer")]) {
        const channel = channelFrom(renderer);
        if (channel) channels.set(channel.id, channel);
      }
      continuation = nextToken(response.data);
      if (!continuation) break;
    }

    if (channels.size < 30) {
      const page = await subscriptionsFromPage();
      for (const channel of page.channels) channels.set(channel.id, channel);
      let token = page.continuation;
      for (let index = 0; token && index < 25; index += 1) {
        const response = await bridgeCall("browse", { continuation: token });
        if (!response.ok || !response.data) break;
        for (const renderer of [...Bell.findKey(response.data, "channelRenderer"), ...Bell.findKey(response.data, "gridChannelRenderer")]) {
          const channel = channelFrom(renderer);
          if (channel) channels.set(channel.id, channel);
        }
        token = nextToken(response.data);
      }
    }

    if (!channels.size) {
      const feed = await subscriptionsFromFeed();
      for (const channel of feed.channels) channels.set(channel.id, channel);
    }

    if (!channels.size) return { ok: false, error: "no channels" };
    await send("ingestChannels", { channels: [...channels.values()] });
    return { ok: true, count: channels.size };
  }

  function interpretNotification(text) {
    const patterns = [
      { kind: "live", regex: /^(.*?)\s+is\s+live\b[:]?\s*(.*)$/i, context: "" },
      { kind: "reply", regex: /^(.*?)\s+replied to your comment\b[:]?\s*(.*)$/i, context: "Replied to your comment" },
      { kind: "reply", regex: /^(.*?)\s+replied\b[:]?\s*(.*)$/i, context: "Replied" },
      { kind: "reply", regex: /^(.*?)\s+commented on your (?:comment|post)\b[:]?\s*(.*)$/i, context: "Commented on your post" },
      { kind: "mention", regex: /^(.*?)\s+mentioned you\b[^:]*[:]?\s*(.*)$/i, context: "Mentioned you" },
      { kind: "upload", regex: /^(.*?)\s+uploaded\b[:]?\s*(.*)$/i, context: "" },
      { kind: "upload", regex: /^(.*?)\s+(?:posted|premieres)\b[:]?\s*(.*)$/i, context: "" },
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern.regex);
      if (!match) continue;
      const title = match[2] ? match[2].replace(/^["“]|["”]$/g, "") : pattern.context || "New activity";
      return { channelTitle: match[1], title, context: pattern.context, kind: pattern.kind };
    }
    return { channelTitle: "", title: text, context: "", kind: "notice" };
  }

  function notificationFrom(renderer) {
    const text = Bell.runsText(renderer.shortMessage);
    const notificationId = renderer.notificationId || `${text}`.slice(0, 120);
    const sent = Bell.runsText(renderer.sentTimeText);
    const navigation = renderer.navigationEndpoint || {};
    const url =
      (navigation.commandMetadata && navigation.commandMetadata.webCommandMetadata
        ? navigation.commandMetadata.webCommandMetadata.url
        : "") ||
      (navigation.urlEndpoint && navigation.urlEndpoint.url) ||
      "";
    const videoId =
      (url.match(/[?&]v=([\w-]{11})/) || [])[1] ||
      (navigation.watchEndpoint && navigation.watchEndpoint.videoId) ||
      "";
    const channelMatch = url.match(/\/channel\/(UC[\w-]{22})/);
    const navigationId =
      navigation.browseEndpoint && navigation.browseEndpoint.browseId ? navigation.browseEndpoint.browseId : "";
    const channelId = channelMatch ? channelMatch[1] : navigationId.startsWith("UC") ? navigationId : "";
    const interpreted = interpretNotification(text);
    if (!notificationId) return null;
    return {
      id: `n:${notificationId}`,
      notificationId,
      channelId,
      channelTitle: interpreted.channelTitle,
      avatar: thumbUrl(renderer.thumbnail),
      thumbnail: thumbUrl(renderer.videoThumbnail),
      videoId,
      title: interpreted.title,
      context: interpreted.context,
      text,
      kind: interpreted.kind,
      read: Boolean(renderer.read),
      publishedAt: Date.now() - Bell.parseRelativeTime(sent),
      url: videoId ? Bell.videoUrl(videoId) : channelId ? `https://www.youtube.com/channel/${channelId}` : "https://www.youtube.com/",
    };
  }

  async function syncNotifications(force) {
    if (!snapshot) return { ok: false };
    if (!force && snapshot.meta.lastNotifSync && Date.now() - snapshot.meta.lastNotifSync < NOTIF_TTL) {
      return { ok: true, skipped: true };
    }
    const notes = [];
    const readIds = [];
    let continuation = "";
    for (let page = 0; page < 5; page += 1) {
      const response = await bridgeCall(
        "notification/get_notification_menu",
        continuation ? { continuation } : {}
      );
      if (!response.ok || !response.data) break;
      for (const renderer of Bell.findKey(response.data, "notificationRenderer")) {
        const note = notificationFrom(renderer);
        if (!note) continue;
        notes.push(note);
        if (note.read) readIds.push(note.id);
      }
      continuation = nextToken(response.data);
      if (!continuation) break;
    }
    if (!notes.length) return { ok: false, error: "no notifications" };
    await send("ingestNotifications", { notes, readIds });
    return { ok: true, count: notes.length };
  }

  async function pull(retries = 2) {
    const reply = await send("snapshot");
    if (reply.ok) {
      snapshot = reply.result;
      BellUI_CONTAINER.setSnapshot(snapshot);
      paintBadge();
      return snapshot;
    }
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      return pull(retries - 1);
    }
    return snapshot;
  }

  async function refresh({ force = false, full = false } = {}) {
    if (inflight) return inflight;
    syncing = true;
    BellUI_CONTAINER.setSyncing(true);
    inflight = (async () => {
      try {
        await pull();
        if (full) await syncSubscriptions(true);
        await syncNotifications(force);
        await send("refreshUploads", { force, limit: force ? 60 : 25 });
        await pull();
      } finally {
        syncing = false;
        inflight = null;
        BellUI_CONTAINER.setSyncing(false);
      }
    })();
    return inflight;
  }

  function paintBadge() {
    if (!snapshot || !badge) return;
    const items = Bell.composeItems(snapshot);
    const count = items.filter((item) => item.unread && Date.now() - item.publishedAt < 14 * Bell.DAY).length;
    badge.textContent = count ? (count > 99 ? "99+" : String(count)) : "";
    badge.style.display = count ? "block" : "none";
  }

  function attachBadge() {
    const button = document.querySelector("ytd-notification-topbar-button-renderer");
    if (!button) return;
    if (!badge || !badge.isConnected) {
      badge = document.createElement("span");
      badge.id = "bell-count";
      button.appendChild(badge);
    }
    paintBadge();
  }

  const actions = {
    onOpen(item, newTab) {
      if (item.channelId) send("recordOpen", { channelId: item.channelId });
      if (newTab) window.open(item.url, "_blank", "noopener");
      else window.location.assign(item.url);
    },
    onRead(ids) {
      send("markRead", { ids });
    },
    onSeen(ids) {
      send("markRead", { ids });
    },
    onMarkAll() {
      send("markAllRead", {});
    },
    onSettings(patch) {
      send("setSettings", { patch });
    },
    onToggleMute(channelId, muted) {
      send("toggleMute", { channelId, muted });
    },
    onRefresh(force) {
      refresh({ force: Boolean(force) });
    },
    onFullSync() {
      refresh({ force: true, full: true });
    },
    onOpenChannel(channelId) {
      if (channelId) window.location.assign(`https://www.youtube.com/channel/${channelId}`);
    },
    onClose() {
      send("markSeen", {});
      const bell = document.querySelector("ytd-notification-topbar-button-renderer");
      if (bell && bell.focus) bell.focus({ preventScroll: true });
    },
  };

  const BellUI_CONTAINER = BellUI.create({ container: mount, actions });

  function togglePanel() {
    if (BellUI_CONTAINER.isOpen()) {
      BellUI_CONTAINER.close();
      return;
    }
    BellUI_CONTAINER.open();
    if (snapshot) BellUI_CONTAINER.setSnapshot(snapshot);
    pull();
    const stale = !snapshot || Date.now() - (snapshot.meta.lastNotifSync || 0) > NOTIF_TTL;
    if (stale) {
      BellUI_CONTAINER.setSyncing(true);
      syncNotifications(false)
        .then(() => pull())
        .finally(() => BellUI_CONTAINER.setSyncing(false));
    }
    if (!snapshot || Date.now() - (snapshot.meta.lastSubsSync || 0) > SUBS_TTL) {
      syncSubscriptions(false).then(() => refresh({ force: false }));
    }
  }

  document.addEventListener(
    "click",
    (event) => {
      const bell =
        event.target && event.target.closest
          ? event.target.closest("ytd-notification-topbar-button-renderer, #notification-button")
          : null;
      if (!bell) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      togglePanel();
    },
    true
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "N" || !event.shiftKey || !event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target && (target.closest("input, textarea, [contenteditable='true']") || target.isContentEditable)) return;
      event.preventDefault();
      togglePanel();
    },
    true
  );

  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === "togglePanel") togglePanel();
  });

  let storageTimer = 0;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (!Object.keys(changes).some((key) => key.startsWith("bell:"))) return;
    clearTimeout(storageTimer);
    storageTimer = setTimeout(() => pull(0), 250);
  });

  attachBadge();
  setInterval(attachBadge, 2500);

  pull().then(() => {
    refresh({ force: false });
    if (Date.now() - (snapshot.meta.lastSubsSync || 0) > SUBS_TTL) syncSubscriptions(false);
  });

  setInterval(() => {
    if (!BellUI_CONTAINER.isOpen()) pull();
  }, 60000);
})();
