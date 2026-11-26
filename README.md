# Bell

A notifications panel for YouTube that shows **everything**: every upload from every channel you subscribe to,
not just the handful YouTube decides are important, plus the replies, mentions and live streams from your own
notification inbox. It replaces the bell panel in place — same position, same look, more information.

![The panel](assets/panel.png)

## Install (unpacked)

1. Open `chrome://extensions` in Vivaldi (or Chrome, Edge, Brave)
2. Turn on **Developer mode**
3. Click **Load unpacked** and choose this folder
4. Open [youtube.com](https://www.youtube.com) signed in — the first sync takes a minute, then the bell badge
   counts uploads from every subscription

Vivaldi also accepts `vivaldi://extensions`; the extension survives restarts because the folder stays put.

<p align="center"><img src="assets/panel-light.png" width="420" alt="The same panel in light mode"></p>

## What it does

- **Every subscription, not the algorithm.** YouTube only notifies for channels whose bell is set to *All*, and
  then sorts a handful into *Important*. Bell reads the public upload feed of every channel you subscribe to and
  merges it with your real notification inbox, so a channel with the bell off still appears.
- **Grouped by day**, with a marker for everything new since you last opened the panel, and honest read state:
  opening the panel marks what you saw as read, closing it moves the line.
- **Filters that stay put.** All / Uploads / Replies / Live, Shorts hidden by default, unread-only,
  only channels you actually open, and per-channel muting that works across sessions.
- **Search** titles and channels with `/`, without leaving the panel.
- **Keyboard-first**: `j`/`k` or arrows to move, `Enter` to open, `m` to mark read, `r` to refresh,
  `Esc` to close. `Alt+Shift+N` opens it from anywhere on YouTube. ⌘/Ctrl-click or middle-click opens in a new tab.
- **Per-row actions** on hover: mark read, mute the channel, open the channel, copy the link.
- **Badge** replaces YouTube's count with the number of uploads and replies you have not seen, kept fresh in the
  background even when the tab is closed.
- Light and dark themes, compact rows, reduced motion, and a real focus trap.

## Where the data comes from

| Source | What | Needs sign-in |
| --- | --- | --- |
| `youtube.com/feeds/videos.xml` | every upload, per subscribed channel | no |
| YouTube's notification menu (`notification/get_notification_menu`) | replies, mentions, live, premieres | yes |
| `FEchannels` / `/feed/channels` | the subscription list and avatars | yes |

Uploads are cached in `chrome.storage.local` for 60 days. The background worker refreshes the stalest channels
every 15 minutes (four-hour freshness), backs off for 30 minutes on a 429, and never writes anything back to
YouTube. Read state, mutes and settings live only on this machine. There is no server.

## Limitations

- Desktop Chromium only (Vivaldi, Chrome, Edge, Brave). YouTube's iOS app cannot be extended; the badge and panel
  exist wherever the browser is signed in.
- Reply and mention rows depend on YouTube's own inbox payload, which can change without notice; uploads keep
  working if it does.
- YouTube's RSS feed carries 15 recent uploads per channel and no duration or live flag, so a live item is shown
  only when the notification inbox knows about it.

## Development

```sh
python3 dev/make-fixtures.py     # refresh the real-upload fixtures
python3 -m http.server 8765      # from the repo root
python3 dev/shoot.py             # screenshots every UI state into dev/shots
python3 dev/test-ui.py           # interaction tests against the harness
python3 dev/test-extension.py    # loads the extension in Chromium and syncs real RSS
```

GPL-3.0. Built by [Marcus](https://midgarcorp.cc).
