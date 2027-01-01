# Yasumaro - Chrome Web Store Listing

Source of truth for the store submissions of the Yasumaro extension.
For GA, the same text is shared across Chrome / Edge / AMO (owner decision 2026-11-24; no per-store listing files exist in the repo).
Target version: 6.10.0 (latest stable store release; `package.json` is the 6.11.1 development line and is not uploaded to stores). Version bumped from 6.9.88 on 2026-12-25 for the v6.10.0 stable release; see CHANGELOG.md for changes. Tag push and store submission are the owner's actions.

## Store identity

- Title: Yasumaro - AI Browsing Logger
- Short name: Yasumaro
- Description: Save browsing history with AI summaries to local SQLite. Built-in AI, content cleansing, archive. Obsidian optional.
- Category: Productivity
- Language: English
- Homepage: https://github.com/armaniacs/yasumaro
- Privacy policy: https://armaniacs.github.io/yasumaro/PRIVACY.md
- Contact: GitHub Issues (see the homepage repository)
- Icons (sizes verified against the file names):
  - `public/icons/icon16.png` - 16x16
  - `public/icons/icon48.png` - 48x48
  - `public/icons/icon128.png` - 128x128

## Single purpose

Yasumaro has a single purpose: logging the pages you choose to record and summarizing them with AI. When a page is recorded, the page body text is sent to the AI provider you selected so it can generate a summary. Nothing else leaves your device unless you switch on one of the optional sharing features below, and each of those asks for your approval first.

## Full description

Yasumaro is a browsing logger that saves your history with AI summaries. It runs on Chrome, Edge, and Firefox.

When you record a page, the page text is sent to the AI service you chose so it can write a summary. Everything else stays on your device.

- Records automatically based on how long you stay and how far you scroll, or manually with Record Now
- Record Without AI saves the entry with no sending at all
- Type y in the address bar or press Alt+Shift+Y to record without opening the popup
- Keeps everything in a local SQLite history on your device
- Dashboard analytics panels (time-of-day heatmap, stay-time ranking, domain analysis, tag trends and clusters, word clusters) computed on your device only
- Optional daily notes in Obsidian, local Markdown files, and archive files you can import back later
- Cleans personal details out of saved text, spots private pages on its own, and lets you filter domains and set per-site AI rules
- Keeps an on-device log of every AI send, backs up to Gist only if you switch it on, and offers a minimal webhook export (experimental) that stays off until you set it up
- Built-in browser AI option summarizes without sending page text anywhere (Chrome and Edge only; not available in Firefox)

Firefox note: to connect to Obsidian over HTTPS, register the Obsidian certificate in Firefox's own certificate store (Firefox does not read the operating system store by default). See docs/OBSIDIAN_SETUP_GUIDE.md.

Your data stays yours: there is no developer server, ever. Optional extras (Obsidian sync, Gist backup, webhooks, bug reports) run only when you turn them on.

## Features

- Automatic AI-summary recording by dwell time and scroll depth
- Manual Record Now and Record Without AI
- Omnibox recording (keyword `y`) and shortcut recording (`Alt+Shift+Y`)
- Local SQLite history database on your device
- Dashboard analytics panels (8 panels, on-device only)
- Chrome, Edge, and Firefox support
- Optional Obsidian daily notes
- Local Markdown export
- History archive import and export
- 4 privacy modes
- PII masking (personal details cleaned before saving)
- Private-page auto-detect (banking, mail, and similar pages are held back)
- Domain filters in uBlock format
- Per-domain AI policy (send as-is, record without summary, or always mask)
- AI audit log (when, where, and how much was sent, kept on-device only)
- Optional Gist sync backup
- Optional minimal webhook export (experimental, https loopback destinations only; resend from history is not available)
- Built-in browser AI option (on-device summarization; Chrome and Edge only)

## Permissions justification

Every entry below is one specific reason. Nothing here is requested "to make the extension work" in general. The table matches the built manifest of this version entry by entry. `omnibox` and `commands` are manifest keys, not permissions, and add no permission warning.

| Permission | Why Yasumaro needs it |
|-----------|----------------------|
| `storage` | Keeps your settings and encrypted keys on this device so your setup survives a browser restart. |
| `unlimitedStorage` | Lets a multi-year browsing log grow past the normal browser quota instead of losing old entries. |
| `scripting` | Runs the in-page reader that measures stay time and pulls the text of pages you record. |
| `activeTab` | Reads the open tab once when you press Record Now or trigger a manual save. |
| `offscreen` (Chrome and Edge only) | Keeps the on-device history database running in a hidden page so no extra window pops up. Not requested on Firefox, which hosts the database in its background page. |
| `favicon` (Chrome and Edge only) | Shows each site's icon next to its history row so you can recognize entries at a glance. Not requested on Firefox. |
| `notifications` | Shows a short note when a recording, backup, or blocked send needs your attention. |
| `webRequest` | Reads page privacy headers to catch private pages before automatic recording touches them. |
| `declarativeNetRequest` | Removes one request header on calls to your self-hosted AI helper so its default setup accepts the connection. |
| `alarms` | Wakes the extension on a timer to close idle sessions and clear expired entries. |
| `contextMenus` | Adds a right-click entry that records the page without opening the popup. |
| `downloads` | Writes Markdown exports and history archive files into your Downloads folder. |
| `omnibox` (keyword `y`, manifest key) | Records the current tab when you type `y` and press Enter in the address bar. |
| `commands` (`record-current-page`, `Alt+Shift+Y`, manifest key) | Records the current tab from the keyboard without opening any window. |
| `content_scripts` (matches `<all_urls>`) | Watches visits on any site so automatic logging works everywhere you browse; full text is pulled only on domains you allow. |
| `host_permissions`: 16 local loopback entries | Reaches AI helpers and note tools running on your own computer, never anyone else's server. |
| `host_permissions`: required AI provider domains (14 entries) | Sends page text for summaries only to the AI service you picked. |
| `host_permissions`: `api.github.com` | Creates and updates backup gists only after you switch on Gist sync. |
| `optional_host_permissions` (32 entries) | Stays ungranted until you approve an extra AI service or list source, one prompt per addition. |

## Host permissions detail

- Local loopback (16 entries, always granted): `http`/`https` x `127.0.0.1`/`localhost` x 4 local ports (27123, 27124, 11434, 1234). Used only for helpers and note tools on your own computer.
- Required AI provider domains (14 entries, always granted, used only for the provider you select):
  - `generativelanguage.googleapis.com`
  - `api.openai.com`, `*.openai.com`
  - `api.anthropic.com`
  - `api.groq.com`
  - `mistral.ai`, `api.mistral.ai`
  - `deepseek.com`, `api.deepseek.com`
  - `voyageai.com`
  - `volcengine.com`
  - `z.ai`
  - `wandb.ai`
  - `api.ai.sakura.ad.jp`
- `api.github.com` (always granted): Gist backup only. Disabled until you turn on Gist sync and enter a personal token.
- `optional_host_permissions` (32 entries, granted only after your approval): additional AI providers plus filter-list and metadata sources. Each new destination prompts you before it is added.

## Privacy summary

- Your history and settings live on your device by default. There is no developer server and no developer-side data collection (Firefox: `data_collection_permissions` is `none`, because nothing is sent to the developer; AI provider calls go to the endpoint you configure).
- Page body text is sent to your chosen AI provider for summarization. That is the single purpose stated above.
- The built-in browser AI option summarizes with no sending at all.
- Obsidian sync, Gist sync, and webhook export are optional and off by default.
- Gist sync sends only your token and the records you select to `api.github.com`.
- Webhook export sends only the masked title, masked summary, tags, and URL to the address you enter. Only https loopback destinations in the dedicated allowlist are saved and sent; anything else is rejected at save time and blocked before any network access. Page text is never included. The feature is experimental, and resending from history is not available in this release.
- The Report a Bug button only opens a GitHub issue tab with a preview you can review. Closing the preview sends nothing.
- Full text: https://armaniacs.github.io/yasumaro/PRIVACY.md

## Screenshots TODO (1280x800)

Capture each screen at 1280x800 from the 6.10.0 build before submitting. This needs a real browser display and is the owner's task; nothing here has been captured for 6.10.

- [ ] Popup recording screen (Record Now / Record Without AI buttons visible)
- [ ] Dashboard history (saved entries with summaries)
- [ ] Privacy tab (consent, retention, and export settings)
- [ ] AI provider settings (provider list and per-domain policy)
- [ ] Check `dev-docs/store-assets/1400-560.png` and `440-280.png` against the 6.10 UI and replace them if they look outdated

Use a clean profile: no test history and no real site contents in the frame.

## Version history

- 6.10.0 (2026-12-31): New stable line. Bundles all changes from 6.9.0 through 6.9.88 on top of 6.8.21, including the first Firefox stable build and the end of legacy wa-sqlite migration. See CHANGELOG.md and docs/MIGRATION_GUIDE_FROM_6_8.md.
- 6.9.88 (2026-12-20): Release candidate after v6.9.87. Retires legacy wa-sqlite migration, adds the optional Brave GA smoke target, and includes security, reliability, and test improvements. See CHANGELOG.md.
- 6.9.75 (2026-11-11): Release packaging fix so the published package versions stay in sync. No behavior change.
