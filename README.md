<p align="center">
  <img src="extension/icons/icon128.png" alt="PlayMend Icon" width="96" />
</p>

<h1 align="center">PlayMend</h1>

<p align="center">
  Local video playback diagnostics and guided fixes for Microsoft Edge and Google Chrome.
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-TW.md">繁體中文</a>
</p>

---

Video stuck buffering, frozen, muted, or refusing to play? **PlayMend** inspects the primary video on the current page, identifies the most likely cause, and offers safe, targeted fixes when available.

## Features

- **Focused Diagnosis** — Distinguishes server access errors (HTTP 403 / 404 / 5xx), slow loading and buffering, decoding issues, transparent overlays, muted playback, and suspected local blocking.
- **Guided Fixes** — Applies only applicable actions: resume playback, unmute with playback verification, clear transparent overlays, switch to a lower-quality source when provided by the player, or reload while preserving playback position.
- **Transparent Extension Check** — When local blocking is suspected, optional extension management access lets you review candidate extensions before pausing anything. Extensions are tested one by one and restored automatically.
- **Local & Private** — Runs entirely in your browser with no account, tracking, or external servers. Includes light/dark modes, four accent colors, and 14 interface languages.
- **14 Languages** — English, 繁體中文, 简体中文, 日本語, 한국어, Español, Français, Deutsch, Português (Brasil), Русский, Bahasa Indonesia, Tiếng Việt, ไทย, and العربية. Follows your browser language, or pick one from the globe menu.

## Installation

1. [Download the PlayMend ZIP](https://github.com/Raven03115/PlayMend/archive/refs/heads/main.zip) and extract it to a permanent folder.
2. Open `edge://extensions` in Microsoft Edge or `chrome://extensions` in Google Chrome.
3. Enable **Developer mode** and click **Load unpacked**.
4. Select the extracted **`PlayMend-main/extension`** folder (the folder containing `manifest.json`).
5. Pin **PlayMend** to your toolbar and refresh any video tabs that were already open. PlayMend cannot inspect a tab until it has been refreshed, and shows a **Refresh this tab** button when needed.

> **Updating & Uninstalling:** Before updating or removing PlayMend, make sure any temporarily paused extensions have been restored. To update, replace the `extension` folder contents, click **Reload** on the extensions page, then refresh open video tabs.

## How to Use

1. Open a video page and make sure the main player is visible on screen.
2. Click the **PlayMend** toolbar icon to view the diagnosis and available actions.
3. Click the suggested fix button if one is available. If the server rejects access (e.g., HTTP 403/404/5xx), PlayMend explains the restriction instead of running ineffective fixes.
4. If local blocking is suspected, you may optionally grant extension management permission, inspect the candidate list, and run the one-by-one check.

> **Note on Extension Testing:** Temporarily pausing an extension affects all tabs in the same browser profile and may briefly reduce protection. You can click **Restore Now** at any time, and PlayMend also attempts automatic restoration when you leave or close the tab.

## Limitations

- Server-side restrictions, missing media, and DRM limits cannot be bypassed; PlayMend only reports the cause.
- Complex custom players, live streams, closed Shadow DOM, or multi-source MSE players may have limited attribution or quality-switching support.
- Browser internal pages (`edge://`, `chrome://`) and extension store pages are not supported.

## Privacy

All diagnostics run locally in your browser. No browsing history, URLs, or extension lists are transmitted to the developer. See the [Privacy Policy](PRIVACY.md) for full details.

## Feedback & Support

[Report a Bug](https://github.com/Raven03115/PlayMend/issues/new?template=bug.yml) · [Feature Request](https://github.com/Raven03115/PlayMend/issues/new?template=idea.yml) · [All Issues](https://github.com/Raven03115/PlayMend/issues)

GitHub Issues are public. Please remove private URLs, credentials, or any personally identifiable information before submitting. PlayMend never uploads diagnostics automatically.
