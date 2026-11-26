var BellUI = (() => {
  const ICONS = {
    refresh:
      '<svg viewBox="0 0 24 24"><path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z"/></svg>',
    more: '<svg viewBox="0 0 24 24"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/></svg>',
    search:
      '<svg viewBox="0 0 24 24"><path d="M20.87 20.17 14.6 13.9a7.5 7.5 0 1 0-1.06 1.06l6.27 6.27 1.06-1.06ZM4.5 10.5a6 6 0 1 1 12 0 6 6 0 0 1-12 0Z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="m12.7 12 5.6-5.6-1.1-1.1L11.6 11 6 5.4 4.9 6.5 10.5 12l-5.6 5.6 1.1 1.1 5.6-5.6 5.6 5.6 1.1-1.1L12.7 12Z"/></svg>',
    channels:
      '<svg viewBox="0 0 24 24"><path d="M4 6h10v2H4V6Zm0 5h10v2H4v-2Zm0 5h7v2H4v-2Zm14.5-5.2-3.6 3.6 1.4 1.4 2.2-2.2 4.8 4.8 1.4-1.4-6.2-6.2Z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M20 18.3 5.7 4 4.3 5.4l4.2 4.2H5v5.6h3l4 4v-6.1l4.1 4.1a6.9 6.9 0 0 1-2.1 1.2v2.1a9 9 0 0 0 3.5-1.7l1.1 1.1L20 18.3Zm-6-10.9-2-2V2.8l4 4v1.8l-2-1.2Zm5.5 1.2-1.9 1.9c.1.3.1.6.1.9v1.9l2 2v-4.9c0-.7-.1-1.3-.2-1.8Z"/></svg>',
    bellOff:
      '<svg viewBox="0 0 24 24"><path d="M3.3 2 2 3.3 5 6.3v5.2c0 3.5 1.6 6.4 4.5 7.3V20a2.5 2.5 0 0 0 5 0v-1.2c.6-.2 1.2-.5 1.7-.9l3.5 3.5 1.3-1.3L3.3 2Zm6.7 18a.5.5 0 0 1-.5-.5v-.6c.2 0 .3.1.5.1h1.5v1.1a.5.5 0 0 1-.5.5h-1Z"/><path d="M18 11.5V7a6 6 0 0 0-8.5-5.4l1.6 1.6A4 4 0 0 1 16 7v4.5c0 1 .3 1.9.8 2.7l1.5-1.5c-.2-.4-.3-.8-.3-1.2Z"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22Zm7-6v-5a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10.6 13.4a1 1 0 0 0 1.4 0l4.2-4.2 1.4 1.4-4.2 4.2a3 3 0 0 1-4.2-4.2L11.3 8l1.4 1.4-2.1 2.1a1 1 0 0 0 0 1.9Z"/><path d="M13.4 10.6a1 1 0 0 0-1.4 0l-4.2 4.2-1.4-1.4 4.2-4.2a3 3 0 0 1 4.2 4.2l-2.1 2.1-1.4-1.4 2.1-2.1a1 1 0 0 0 0-1.4Z"/></svg>',
    open: '<svg viewBox="0 0 24 24"><path d="M14 3h7v7h-2V6.4L9.4 16 8 14.6 17.6 5H14V3ZM5 5h6v2H7v10h10v-4h2v6H5V5Z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M12 6c4.4 0 8 3.6 8 6s-3.6 6-8 6-8-3.6-8-6 3.6-6 8-6Zm0 2c-2.8 0-5.2 2-6 4 .8 2 3.2 4 6 4s5.2-2 6-4c-.8-2-3.2-4-6-4Zm0 1.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z"/></svg>',
  };

  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const PAGE_SIZE = 160;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ESCAPES[character]);
  }

  function avatarMarkup(item, extraClass = "") {
    if (item.avatar) {
      return `<img class="avatar ${extraClass}" src="${esc(item.avatar)}" alt="" loading="lazy" decoding="async">`;
    }
    const title = item.channelTitle || "?";
    return `<span class="avatar letter ${extraClass}" style="background:${Bell.colourFor(item.channelId || title)}">${esc(
      Bell.initialOf(title)
    )}</span>`;
  }

  function thumbMarkup(item) {
    if (!item.videoId) return "";
    const high = item.thumbnail || `https://i.ytimg.com/vi/${esc(item.videoId)}/hq720.jpg`;
    const low = item.thumbnail ? "" : `https://i.ytimg.com/vi/${esc(item.videoId)}/hqdefault.jpg`;
    return `<span class="thumb">
      <img src="${esc(high)}"${low ? ` data-fallback="${low}"` : ""} alt="" loading="lazy" decoding="async">
      <span class="thumb-actions">
        <button type="button" data-act="read" title="Mark as read">${ICONS.check}</button>
        <button type="button" data-act="menu" title="More actions">${ICONS.more}</button>
      </span>
    </span>`;
  }

  function create({ container, actions }) {
    let snapshot = {
      channels: {},
      items: {},
      notes: {},
      read: {},
      opens: {},
      settings: { ...Bell.DEFAULT_SETTINGS },
      meta: { ...Bell.DEFAULT_META },
    };
    let all = [];
    let visible = [];
    let filter = "all";
    let query = "";
    let searchOpen = false;
    let renderLimit = PAGE_SIZE;
    let selectedId = "";
    let syncing = false;
    let opened = false;
    let contextItem = null;
    let channelQuery = "";
    let ticker = 0;

    container.innerHTML = `
      <div class="panel" role="dialog" aria-label="Notifications" tabindex="-1">
        <header class="head">
          <div class="head-title">
            <h2>Notifications</h2>
            <span class="new-pill" hidden></span>
          </div>
          <div class="head-actions">
            <button class="icon-btn" type="button" data-act="search" title="Search (/)">${ICONS.search}</button>
            <button class="icon-btn" type="button" data-act="refresh" title="Refresh (R)">${ICONS.refresh}</button>
            <button class="icon-btn" type="button" data-act="more" title="More">${ICONS.more}</button>
          </div>
        </header>
        <div class="filters">
          <div class="chips" role="tablist" aria-label="Notification type">
            <button class="chip" type="button" data-filter="all" role="tab">All</button>
            <button class="chip" type="button" data-filter="uploads" role="tab">Uploads</button>
            <button class="chip" type="button" data-filter="replies" role="tab">Replies</button>
            <button class="chip" type="button" data-filter="live" role="tab">Live</button>
          </div>
          <button class="channels-btn" type="button" data-act="channels">${ICONS.channels}<span>Channels</span></button>
        </div>
        <div class="search-row" hidden>
          ${ICONS.search}
          <input type="search" placeholder="Search titles and channels" aria-label="Search notifications" spellcheck="false">
          <button class="search-clear" type="button" data-act="search-close">Esc</button>
        </div>
        <div class="scroller" tabindex="-1">
          <div class="list" role="list"></div>
        </div>
        <footer class="foot">
          <span class="foot-status"></span>
          <button class="link-btn" type="button" data-act="mark-all">Mark all read</button>
        </footer>
        <div class="popover channels-pop" hidden></div>
        <div class="popover more-pop" hidden></div>
        <div class="context" hidden></div>
      </div>`;

    const root = container.querySelector(".panel");
    const list = container.querySelector(".list");
    const scroller = container.querySelector(".scroller");
    const searchRow = container.querySelector(".search-row");
    const searchInput = searchRow.querySelector("input");
    const pill = container.querySelector(".new-pill");
    const status = container.querySelector(".foot-status");
    const chips = container.querySelector(".chips");
    const channelsPop = container.querySelector(".channels-pop");
    const morePop = container.querySelector(".more-pop");
    const context = container.querySelector(".context");

    const openCount = (channelId) => snapshot.opens[channelId] || 0;

    function feedItems() {
      let items = all;
      if (snapshot.settings.hideShorts) items = items.filter((item) => !item.shorts);
      if (snapshot.settings.watchedOnly) items = items.filter((item) => openCount(item.channelId) > 0);
      return items;
    }

    function baseItems() {
      let items = feedItems();
      if (query) {
        const needle = query.toLowerCase();
        items = items.filter(
          (item) =>
            (item.title || "").toLowerCase().includes(needle) ||
            (item.channelTitle || "").toLowerCase().includes(needle) ||
            (item.note || "").toLowerCase().includes(needle)
        );
      }
      return items;
    }

    function kindMatches(item, kind) {
      if (kind === "all") return true;
      if (kind === "uploads") return item.kind === "upload";
      if (kind === "live") return item.live || item.kind === "live";
      return item.kind === "reply" || item.kind === "comment" || item.kind === "mention" || item.kind === "notice";
    }

    function computeVisible() {
      let items = baseItems().filter((item) => kindMatches(item, filter));
      if (snapshot.settings.unreadOnly) items = items.filter((item) => item.unread);
      visible = items;
    }

    function counts() {
      const base = baseItems();
      return {
        all: base.length,
        uploads: base.filter((item) => kindMatches(item, "uploads")).length,
        replies: base.filter((item) => kindMatches(item, "replies")).length,
        live: base.filter((item) => kindMatches(item, "live")).length,
      };
    }

    function channelBuckets() {
      const buckets = new Map();
      for (const item of baseItems()) {
        if (!item.channelId) continue;
        const entry = buckets.get(item.channelId) || {
          id: item.channelId,
          title: item.channelTitle,
          avatar: item.avatar,
          count: 0,
        };
        entry.count += 1;
        if (!entry.avatar && item.avatar) entry.avatar = item.avatar;
        buckets.set(item.channelId, entry);
      }
      return [...buckets.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
    }

    function rowMarkup(item) {
      const unread = item.unread ? " is-unread" : "";
      const selected = item.id === selectedId ? " is-selected" : "";
      const noThumb = item.videoId ? "" : " no-thumb";
      const live = item.live ? '<span class="live-pill">LIVE</span>' : "";
      const sub = item.note ? `<div class="row-sub"><span class="note">${esc(item.note)}</span></div>` : "";
      return `<div class="row${unread}${selected}${noThumb}" role="listitem" tabindex="-1" data-id="${esc(item.id)}">
        ${avatarMarkup(item)}
        <div class="body">
          <div class="channel-line">
            <span class="channel-name">${esc(item.channelTitle || "YouTube")}</span>
            ${live}
            <span class="time" data-ts="${item.publishedAt}">${esc(Bell.relativeTime(item.publishedAt))}</span>
          </div>
          <div class="row-title">${esc(item.title)}</div>
          ${sub}
        </div>
        ${item.videoId ? thumbMarkup(item) : ""}
      </div>`;
    }

    function listMarkup() {
      if (!visible.length) return "";
      const lastSeen = snapshot.meta.lastSeen || 0;
      const parts = [];
      let lastGroup = "";
      let rendered = 0;
      let dividerAdded = false;
      for (const item of visible) {
        if (rendered >= renderLimit) break;
        const group = Bell.groupLabel(item.publishedAt);
        if (group !== lastGroup) {
          parts.push(`<div class="section">${esc(group)}</div>`);
          lastGroup = group;
        }
        if (!dividerAdded && lastSeen && filter === "all" && !query && item.publishedAt <= lastSeen && rendered > 0) {
          parts.push('<div class="divider">New since your last visit</div>');
          dividerAdded = true;
        }
        parts.push(rowMarkup(item));
        rendered += 1;
      }
      return parts.join("");
    }

    function emptyMarkup() {
      const noChannels = !Object.keys(snapshot.channels).length;
      if (!all.length && (syncing || noChannels)) {
        if (syncing) return skeletonMarkup();
        return `<div class="empty">${ICONS.bellOff}
          <strong>No subscriptions yet</strong>
          <p>Bell reads the channels you subscribe to on YouTube. Open youtube.com signed in and press refresh.</p>
          <button type="button" data-act="refresh">Try again</button>
        </div>`;
      }
      if (!visible.length) {
        const filtered = filter !== "all" || query || snapshot.settings.unreadOnly;
        return `<div class="empty">${ICONS.check}
          <strong>${filtered ? "Nothing here" : "You're all caught up"}</strong>
          <p>${filtered ? "No notifications match these filters." : "New uploads from your subscriptions will land here."}</p>
          ${filtered ? '<button type="button" data-act="reset-filters">Show everything</button>' : ""}
        </div>`;
      }
      return "";
    }

    function skeletonMarkup() {
      const row = `<div class="skeleton"><i class="a"></i><span><i class="b"></i><i class="c"></i></span><i class="d"></i></div>`;
      return `<div class="empty" style="padding:10px 0 0"><div style="width:100%">${row.repeat(7)}</div></div>`;
    }

    function renderChrome() {
      const newCount = all.filter((item) => item.unread).length;
      pill.hidden = newCount === 0;
      pill.textContent = `${newCount} new`;
      const totals = counts();
      for (const chip of chips.querySelectorAll(".chip")) {
        const kind = chip.dataset.filter;
        chip.classList.toggle("is-on", kind === filter);
        chip.setAttribute("aria-selected", String(kind === filter));
        const value = totals[kind];
        chip.innerHTML = `${kind === "all" ? "All" : kind === "uploads" ? "Uploads" : kind === "replies" ? "Replies" : "Live"}${
          value ? `<span class="chip-count">${value}</span>` : ""
        }`;
      }
      const shown = feedItems();
      const channelTotal = new Set(shown.map((item) => item.channelId)).size;
      const updated = snapshot.meta.lastUploadsSync
        ? Bell.relativeTime(snapshot.meta.lastUploadsSync)
        : "not yet";
      status.textContent = syncing
        ? "Refreshing your subscriptions…"
        : `${shown.length.toLocaleString()} videos from ${channelTotal} channels · updated ${updated}`;
      const markAll = root.querySelector('[data-act="mark-all"]');
      if (markAll) markAll.hidden = !all.some((item) => item.unread);
      root.classList.toggle("compact", Boolean(snapshot.settings.compact));
    }

    function render({ keepScroll = true } = {}) {
      computeVisible();
      const scrollTop = scroller.scrollTop;
      const markup = listMarkup() + emptyMarkup();
      list.innerHTML = markup;
      renderChrome();
      if (keepScroll) scroller.scrollTop = scrollTop;
      const selected = selectedId ? list.querySelector(`[data-id="${cssEscape(selectedId)}"]`) : null;
      if (selected) selected.classList.add("is-selected");
    }

    function cssEscape(value) {
      return String(value).replace(/["\\]/g, "\\$&");
    }

    function setSnapshot(next) {
      snapshot = {
        ...snapshot,
        ...next,
        settings: { ...snapshot.settings, ...(next.settings || {}) },
        meta: { ...snapshot.meta, ...(next.meta || {}) },
      };
      all = Bell.composeItems(snapshot);
      render({ keepScroll: true });
    }

    function setSyncing(value) {
      syncing = value;
      root.querySelector('[data-act="refresh"]').classList.toggle("is-spinning", value);
      renderChrome();
      if (value && !all.length) render({ keepScroll: false });
    }

    function removeItem(id) {
      const index = all.findIndex((item) => item.id === id);
      if (index >= 0) all[index] = { ...all[index], unread: false };
      snapshot.read[id] = Date.now();
      const row = list.querySelector(`[data-id="${cssEscape(id)}"]`);
      if (row) row.classList.remove("is-unread");
      const selected = visible.findIndex((item) => item.id === id);
      renderChrome();
      if (snapshot.settings.unreadOnly && selected >= 0) render();
    }

    function readItem(item) {
      if (!item || !item.unread) return;
      removeItem(item.id);
      actions.onRead([item.id]);
    }

    function openItem(item, newTab) {
      readItem(item);
      actions.onOpen(item, newTab);
    }

    function moveSelection(delta) {
      if (!visible.length) return;
      const current = visible.findIndex((item) => item.id === selectedId);
      const index = current < 0 ? (delta > 0 ? -1 : 0) : current;
      const next = Math.min(visible.length - 1, Math.max(0, index + delta));
      selectedId = visible[next].id;
      for (const row of list.querySelectorAll(".row.is-selected")) row.classList.remove("is-selected");
      const row = list.querySelector(`[data-id="${cssEscape(selectedId)}"]`);
      if (row) {
        row.classList.add("is-selected");
        row.scrollIntoView({ block: "nearest" });
      }
    }

    function selectedItem() {
      return visible.find((item) => item.id === selectedId) || visible[0];
    }

    function showSearch(show) {
      searchOpen = show;
      searchRow.hidden = !show;
      if (show) {
        searchInput.focus();
        searchInput.select();
      } else {
        query = "";
        searchInput.value = "";
        render({ keepScroll: false });
        scroller.focus();
      }
    }

    function closePopovers() {
      channelsPop.hidden = true;
      morePop.hidden = true;
    }

    function closeContext() {
      context.hidden = true;
      contextItem = null;
    }

    function renderChannels() {
      const buckets = channelBuckets();
      const muted = new Set(snapshot.settings.muted || []);
      const rows = buckets
        .map(
          (channel) => `<button class="pop-row" type="button" data-channel="${esc(channel.id)}" data-act="mute-channel">
            ${avatarMarkup({ avatar: channel.avatar, channelTitle: channel.title, channelId: channel.id })}
            <span class="name">${esc(channel.title)}</span>
            <span class="count">${channel.count}</span>
            <span class="mute" title="${muted.has(channel.id) ? "Unmute" : "Mute"}">${
              muted.has(channel.id) ? ICONS.bellOff : ICONS.mute
            }</span>
          </button>`
        )
        .join("");
      const mutedList = (snapshot.settings.muted || [])
        .filter((id) => !buckets.some((channel) => channel.id === id))
        .map(
          (id) => `<button class="pop-row" type="button" data-channel="${esc(id)}" data-act="mute-channel">
            <span class="name">${esc(snapshot.channels[id] ? snapshot.channels[id].title : id)}</span>
            <span class="mute">${ICONS.bellOff}</span>
          </button>`
        )
        .join("");
      channelsPop.innerHTML = `<div class="pop-head">Channels <span>${buckets.length} with uploads</span></div>
        <div class="pop-filter"><input type="search" placeholder="Find a channel" aria-label="Find a channel" spellcheck="false"></div>
        <div class="pop-scroll">${rows || '<div class="pop-empty">No channels in this range.</div>'}
        ${mutedList ? `<div class="pop-head" style="padding-top:14px">Muted <span>hidden from the feed</span></div>${mutedList}` : ""}</div>`;
      const filterInput = channelsPop.querySelector(".pop-filter input");
      filterInput.value = channelQuery;
      const applyChannelQuery = () => {
        channelQuery = filterInput.value.trim().toLowerCase();
        for (const row of channelsPop.querySelectorAll(".pop-row")) {
          const name = row.querySelector(".name");
          row.hidden = Boolean(channelQuery) && !(name && name.textContent.toLowerCase().includes(channelQuery));
        }
      };
      filterInput.addEventListener("input", applyChannelQuery);
      applyChannelQuery();
    }

    function renderMore() {
      const toggle = (key, label) =>
        `<button class="menu-row" type="button" role="menuitemcheckbox" aria-checked="${
          snapshot.settings[key] ? "true" : "false"
        }" data-act="toggle" data-key="${key}"><span class="label">${label}</span><span class="switch"></span></button>`;
      morePop.innerHTML = `<div class="pop-scroll">
        <button class="menu-row" type="button" data-act="mark-all"><span class="label">Mark all as read</span>${ICONS.check}</button>
        <div class="menu-sep"></div>
        ${toggle("unreadOnly", "Unread only")}
        ${toggle("hideShorts", "Hide Shorts")}
        ${toggle("watchedOnly", "Only channels I open")}
        ${toggle("compact", "Compact rows")}
        <div class="menu-sep"></div>
        <button class="menu-row" type="button" data-act="full-sync"><span class="label">Refresh subscriptions</span></button>
      </div>`;
    }

    function showContext(anchor, item) {
      contextItem = item;
      const muted = new Set(snapshot.settings.muted || []).has(item.channelId);
      context.innerHTML = `
        <button type="button" data-act="ctx-read">${ICONS.check}<span>${item.unread ? "Mark as read" : "Mark as unread"}</span></button>
        <button type="button" data-act="ctx-mute">${muted ? ICONS.bell : ICONS.bellOff}<span>${
          muted ? "Unmute channel" : "Mute channel"
        }</span></button>
        <button type="button" data-act="ctx-channel">${ICONS.open}<span>Open channel</span></button>
        <button type="button" data-act="ctx-link">${ICONS.link}<span>Copy link</span></button>`;
      context.hidden = false;
      const rect = anchor.getBoundingClientRect();
      const width = 214;
      const left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width));
      const top = Math.min(window.innerHeight - context.offsetHeight - 8, rect.bottom + 6);
      context.style.left = `${left}px`;
      context.style.top = `${Math.max(8, top)}px`;
    }

    function markAll() {
      for (const item of all) item.unread = false;
      for (const item of all) snapshot.read[item.id] = Date.now();
      actions.onMarkAll();
      render({ keepScroll: true });
    }

    function resetFilters() {
      filter = "all";
      query = "";
      searchInput.value = "";
      searchRow.hidden = true;
      searchOpen = false;
      actions.onSettings({ unreadOnly: false });
      snapshot.settings.unreadOnly = false;
      render({ keepScroll: false });
    }

    function handleListClick(event) {
      const actionButton = event.target.closest("[data-act]");
      const rowElement = event.target.closest(".row");
      if (actionButton && rowElement) {
        const item = all.find((entry) => entry.id === rowElement.dataset.id);
        if (!item) return;
        event.stopPropagation();
        if (actionButton.dataset.act === "read") {
          readItem(item);
        } else if (actionButton.dataset.act === "menu") {
          showContext(actionButton, item);
        }
        return;
      }
      if (!rowElement) {
        closeContext();
        return;
      }
      const item = all.find((entry) => entry.id === rowElement.dataset.id);
      if (!item) return;
      selectedId = item.id;
      openItem(item, event.metaKey || event.ctrlKey);
    }

    function handleKey(event) {
      if (event.target === searchInput) {
        if (event.key === "Escape") {
          event.preventDefault();
          showSearch(false);
        }
        return;
      }
      const key = event.key;
      if (key === "j" || key === "ArrowDown") {
        event.preventDefault();
        moveSelection(1);
      } else if (key === "k" || key === "ArrowUp") {
        event.preventDefault();
        moveSelection(-1);
      } else if (key === "Enter" || key === "o") {
        event.preventDefault();
        const item = selectedItem();
        if (item) openItem(item, event.metaKey || event.ctrlKey);
      } else if (key === "m") {
        event.preventDefault();
        const item = selectedItem();
        if (item) readItem(item);
      } else if (key === "/") {
        event.preventDefault();
        showSearch(true);
      } else if (key === "r") {
        event.preventDefault();
        actions.onRefresh(true);
      } else if (key === "Escape") {
        event.preventDefault();
        if (!context.hidden) closeContext();
        else if (!channelsPop.hidden || !morePop.hidden) closePopovers();
        else if (searchOpen) showSearch(false);
        else close();
      } else if (key === "Tab") {
        const focusable = [...root.querySelectorAll("button, input, [tabindex='0']")].filter(
          (element) => !element.hidden && element.offsetParent !== null
        );
        if (!focusable.length) return;
        const active = container.getRootNode().activeElement;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (active === first || active === root)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    root.addEventListener("keydown", handleKey);

    root.addEventListener("click", (event) => {
      const action = event.target.closest("[data-act]");
      if (!event.target.closest(".context")) closeContext();
      if (!action) {
        if (!event.target.closest(".popover") && !event.target.closest(".row")) closePopovers();
        return;
      }
      const name = action.dataset.act;
      if (name === "refresh") {
        closePopovers();
        actions.onRefresh(true);
      } else if (name === "full-sync") {
        closePopovers();
        actions.onFullSync();
      } else if (name === "search") {
        showSearch(!searchOpen);
      } else if (name === "search-close") {
        showSearch(false);
      } else if (name === "more") {
        const willOpen = morePop.hidden;
        closePopovers();
        if (willOpen) {
          renderMore();
          morePop.hidden = false;
        }
      } else if (name === "channels") {
        const willOpen = channelsPop.hidden;
        closePopovers();
        if (willOpen) {
          renderChannels();
          channelsPop.hidden = false;
        }
      } else if (name === "mark-all") {
        markAll();
        closePopovers();
      } else if (name === "toggle") {
        const key = action.dataset.key;
        const value = !snapshot.settings[key];
        snapshot.settings[key] = value;
        actions.onSettings({ [key]: value });
        renderMore();
        render({ keepScroll: true });
      } else if (name === "mute-channel") {
        const channelId = action.dataset.channel;
        const muted = new Set(snapshot.settings.muted || []);
        const nextMuted = !muted.has(channelId);
        if (nextMuted) muted.add(channelId);
        else muted.delete(channelId);
        snapshot.settings.muted = [...muted];
        actions.onToggleMute(channelId, nextMuted);
        all = Bell.composeItems(snapshot);
        renderChannels();
        render({ keepScroll: true });
      } else if (name === "reset-filters") {
        resetFilters();
      } else if (name === "ctx-read") {
        if (contextItem) readItem(contextItem);
        closeContext();
      } else if (name === "ctx-mute") {
        if (contextItem) {
          const channelId = contextItem.channelId;
          const muted = new Set(snapshot.settings.muted || []);
          const nextMuted = !muted.has(channelId);
          if (nextMuted) muted.add(channelId);
          else muted.delete(channelId);
          snapshot.settings.muted = [...muted];
          actions.onToggleMute(channelId, nextMuted);
          all = Bell.composeItems(snapshot);
          render({ keepScroll: true });
        }
        closeContext();
      } else if (name === "ctx-channel") {
        if (contextItem) actions.onOpenChannel(contextItem.channelId);
        closeContext();
      } else if (name === "ctx-link") {
        if (contextItem) navigator.clipboard.writeText(contextItem.url).catch(() => {});
        closeContext();
      }
    });

    chips.addEventListener("click", (event) => {
      const chip = event.target.closest(".chip");
      if (!chip) return;
      filter = chip.dataset.filter;
      renderLimit = PAGE_SIZE;
      selectedId = "";
      render({ keepScroll: false });
    });

    searchInput.addEventListener("input", () => {
      query = searchInput.value.trim();
      renderLimit = PAGE_SIZE;
      render({ keepScroll: false });
    });

    scroller.addEventListener(
      "scroll",
      () => {
        if (scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 400) return;
        if (visible.length > renderLimit) {
          renderLimit += PAGE_SIZE;
          render({ keepScroll: true });
        }
      },
      { passive: true }
    );

    container.addEventListener(
      "error",
      (event) => {
        const image = event.target;
        if (image && image.dataset && image.dataset.fallback) {
          image.src = image.dataset.fallback;
          delete image.dataset.fallback;
        }
      },
      true
    );

    list.addEventListener("click", handleListClick);
    list.addEventListener("auxclick", (event) => {
      if (event.button !== 1) return;
      const row = event.target.closest(".row");
      if (!row) return;
      const item = all.find((entry) => entry.id === row.dataset.id);
      if (item) {
        event.preventDefault();
        openItem(item, true);
      }
    });

    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!opened) return;
        const path = event.composedPath();
        if (path.includes(container.getRootNode().host)) return;
        if (path.some((node) => node && (node.tagName === "YTD-NOTIFICATION-TOPBAR-BUTTON-RENDERER" || node.id === "notification-button"))) return;
        close();
      },
      true
    );

    window.addEventListener(
      "keydown",
      (event) => {
        if (!opened) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (!context.hidden) closeContext();
          else if (!channelsPop.hidden || !morePop.hidden) closePopovers();
          else if (searchOpen) showSearch(false);
          else close();
        }
      },
      true
    );

    function startTicker() {
      if (ticker) return;
      ticker = window.setInterval(() => {
        if (!opened) return;
        for (const element of list.querySelectorAll(".time[data-ts]")) {
          element.textContent = Bell.relativeTime(Number(element.dataset.ts));
        }
        renderChrome();
      }, 60 * 1000);
    }

    function open() {
      if (opened) return;
      opened = true;
      root.classList.add("is-open");
      root.setAttribute("aria-hidden", "false");
      root.focus({ preventScroll: true });
      startTicker();
      renderChrome();
    }

    function close() {
      if (!opened) return;
      opened = false;
      root.classList.remove("is-open");
      root.setAttribute("aria-hidden", "true");
      closePopovers();
      closeContext();
      const renderedIds = [...new Set([...list.querySelectorAll(".row")].map((row) => row.dataset.id))];
      const unread = all.filter((item) => item.unread && renderedIds.includes(item.id)).map((item) => item.id);
      if (unread.length) {
        actions.onSeen(unread);
        for (const id of unread) {
          snapshot.read[id] = Date.now();
          const item = all.find((entry) => entry.id === id);
          if (item) item.unread = false;
        }
        renderChrome();
      }
      actions.onClose();
    }

    return {
      open,
      close,
      toggle: () => (opened ? close() : open()),
      isOpen: () => opened,
      setSnapshot,
      setSyncing,
      focusSearch: () => showSearch(true),
      contains: (node) => node === container.getRootNode().host || container.getRootNode().host.contains(node),
      renderedIds: () => [...new Set([...list.querySelectorAll(".row")].map((row) => row.dataset.id))],
    };
  }

  return { create };
})();
