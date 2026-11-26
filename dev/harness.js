(async () => {
  const AVATARS = {
    "UCXuqSBlHAE6Xw-yeJA0Tunw":
      "https://yt3.googleusercontent.com/gnvYLhXy8FAlPXZ2RTrkrgj-5kyt0vdE2FUGVOiKGdEZIa-wN5A-7nwZBlWJLzUMmoh1NWAU=s88-c-k-c0x00ffffff-no-rj",
    "UCeeFfhMcJa1kjtfZAGskOCA":
      "https://yt3.googleusercontent.com/_7NuLsyaCWL63spCS74vy7RGd8s5cwx0FATJTvEeew3OH5d7TuD9hGcxbrhoYcMFT4mBxaJm=s88-c-k-c0x00ffffff-no-rj",
    "UCRv3HnP3-DhEcxkal_UbE7w":
      "https://yt3.googleusercontent.com/3WuR-ovvLPJfZJzFS-52ssrywm5kz8eSntXCmLSUEE3A_dJ8o6yZ-tDftuT6PTab8RBx9iVG=s88-c-k-c0x00ffffff-no-rj",
    "UCzzJPMEBlyYlO3NUgWumCcQ":
      "https://yt3.googleusercontent.com/X2ECxoVPQcUbqrgn_TYJUCQm4KDYXlkoAih_2nhhv1Hyzy2lPGQ2cWXqD2W23YTYQpk0JyHTUtw=s88-c-k-c0x00ffffff-no-rj",
    "UCBJycsmduvYEL83R_U4JriQ":
      "https://yt3.googleusercontent.com/qu4TmIaYUlS41-dJ9gZ7DUR3nilvmB5_11i6OKSdvNnBNiyOusZP1bMN6ICnuxtjFBb6ioKgRQ=s88-c-k-c0x00ffffff-no-rj",
    "UCHnyfMqiRRG1u-2MsSQLbXA":
      "https://yt3.googleusercontent.com/7vCbvtCqtjQ3YLgsJt7Y952MQV1sBvhllSCSxHP8sVZdcPCBrITfhkN2RdyCuwPnsByq-1GoA=s88-c-k-c0x00ffffff-no-rj",
    "UC7_YxT-KID8kRbqZo7MyscQ":
      "https://yt3.googleusercontent.com/ytc/AIdro_nfDvwu14-iN5YZcaLIomwno1_3oFcYTmG5_kn7SMj_nec=s88-c-k-c0x00ffffff-no-rj",
  };

  const view = new URLSearchParams(location.search).get("view") || "feed";
  const fixtures = await (await fetch("fixtures.json")).json();
  const now = Date.now();
  const HOUR = 3600000;

  const channels = {};
  for (const channel of fixtures.channels) {
    channels[channel.id] = { id: channel.id, title: channel.title, avatar: AVATARS[channel.id] || "" };
  }

  const items = {};
  for (const item of fixtures.items) {
    items[item.videoId] = {
      videoId: item.videoId,
      channelId: item.channelId,
      channelTitle: item.channelTitle,
      title: item.title,
      publishedAt: Date.parse(item.publishedAt),
      views: item.views,
      shorts: item.shorts,
    };
  }

  const notes = {
    "n:reply-1": {
      id: "n:reply-1",
      channelId: "UCeeFfhMcJa1kjtfZAGskOCA",
      channelTitle: "TechLinked",
      avatar: AVATARS["UCeeFfhMcJa1kjtfZAGskOCA"],
      videoId: "",
      title: "Honestly the cable management alone sold me",
      context: "Replied to your comment",
      text: "TechLinked replied to your comment",
      kind: "reply",
      publishedAt: now - 3.2 * HOUR,
      url: "https://www.youtube.com/watch?v=MhZzeAMprK8",
    },
    "n:live-1": {
      id: "n:live-1",
      channelId: "UCzzJPMEBlyYlO3NUgWumCcQ",
      channelTitle: "CaracarnVi",
      avatar: AVATARS["UCzzJPMEBlyYlO3NUgWumCcQ"],
      videoId: "",
      title: "FFX CSR TrueRNG Speedruns",
      context: "Started streaming",
      text: "CaracarnVi is live",
      kind: "live",
      publishedAt: now - 2.1 * HOUR,
      url: "https://www.youtube.com/@CaracarnVi/live",
    },
    "n:mention-1": {
      id: "n:mention-1",
      channelId: "UCHnyfMqiRRG1u-2MsSQLbXA",
      channelTitle: "Veritasium",
      avatar: AVATARS["UCHnyfMqiRRG1u-2MsSQLbXA"],
      videoId: "",
      title: "Your comment on the entropy video was spot on",
      context: "Mentioned you in a comment",
      text: "Veritasium mentioned you",
      kind: "mention",
      publishedAt: now - 26 * HOUR,
      url: "https://www.youtube.com/@veritasium",
    },
  };

  const read = {};
  const lastSeen = now - 7 * HOUR;
  for (const item of Object.values(items)) {
    if (item.publishedAt < lastSeen - 2 * HOUR) read[`v:${item.videoId}`] = now - 12 * HOUR;
  }
  read["n:mention-1"] = now - 20 * HOUR;

  const snapshot = {
    channels,
    items: view === "empty" ? {} : items,
    notes: view === "empty" ? {} : notes,
    read,
    opens: { "UCeeFfhMcJa1kjtfZAGskOCA": 12, "UCXuqSBlHAE6Xw-yeJA0Tunw": 7, "UCRv3HnP3-DhEcxkal_UbE7w": 4 },
    settings: { hideShorts: true, unreadOnly: false, compact: view === "compact", watchedOnly: false, muted: [] },
    meta: {
      lastSeen,
      lastUploadsSync: view === "empty" ? 0 : now - 4 * 60000,
      lastSubsSync: now - 3 * HOUR,
      lastNotifSync: now - 6 * 60000,
      subscribed: Object.keys(channels).length,
      seeded: true,
    },
  };

  const host = document.createElement("div");
  host.id = "bell-host";
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "../src/panel.css";
  shadow.appendChild(link);
  const mount = document.createElement("div");
  shadow.appendChild(mount);

  const log = [];
  window.__bellLog = log;
  const actions = {
    onOpen: (item) => log.push(["open", item.url]),
    onRead: (ids) => log.push(["read", ids]),
    onSeen: (ids) => log.push(["seen", ids]),
    onMarkAll: () => log.push(["markAll"]),
    onSettings: (patch) => log.push(["settings", patch]),
    onToggleMute: (channelId, muted) => log.push(["mute", channelId, muted]),
    onRefresh: (force) => log.push(["refresh", force]),
    onFullSync: () => log.push(["fullSync"]),
    onOpenChannel: (id) => log.push(["channel", id]),
    onClose: () => log.push(["close"]),
  };

  const ui = BellUI.create({ container: mount, actions });
  ui.setSnapshot(snapshot);
  ui.open();

  if (view === "loading") {
    ui.setSnapshot({ ...snapshot, items: {}, notes: {}, channels: {}, meta: { ...snapshot.meta, lastUploadsSync: 0 } });
    ui.setSyncing(true);
  }

  const panel = mount.querySelector(".panel");
  if (view === "channels") panel.querySelector('[data-act="channels"]').click();
  if (view === "more") panel.querySelector('[data-act="more"]').click();
  if (view === "search") {
    panel.querySelector('[data-act="search"]').click();
    const input = panel.querySelector(".search-row input");
    input.value = "ltt";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (view === "light") {
    document.documentElement.removeAttribute("dark");
    document.body.style.background = "#fff";
  }
  window.__bellPanel = panel;
})();
