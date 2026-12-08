# Screenshot index

Every screenshot set in the repository, what it shows, where it came from and how current it is. Updated 2026-12-08 against `main` a4d2778 (plus the docs refresh).
None of these is a photograph of a phone or of a real Windows 11 PC. Browser pictures are desktop Chrome (phone-sized ones are a phone-sized browser window, not a phone) on a clean GitHub Actions runner; Windows pictures are the WPF app on a GitHub Windows Server runner (`windows-2025`), where Windows 11 effects such as Mica, real DPI scaling or high contrast are not shown.
All data is made up: accounts are `@example.test` addresses on a throw-away local gateway, files are synthetic (`apps/site/capture/make-demo-files.py`).

## Current

| Folder | What | Made by | Matches |
|---|---|---|---|
| `apps/site/assets/shots` (24 pictures + `manifest.json`) | The web app: sign-in, pairing, explorer, previews, icons, transfers, Inbox, dark theme; desktop 1600x1000 and phone-sized 600x1298 (browser window, not a phone) | `apps/site/capture/capture.mjs`, workflow `docs-capture` | Web app on `main` including the pairing orbit link and usability fixes. These are the pictures the website shows |
| `apps/site/assets/win` (4 pictures) | The Windows app (Devices light; Home, Devices with QR code, Settings dark) | Frames from the `desktop-ui` workflow's job log on a GitHub Windows runner | Windows app on `main` (the R64 "Desktop redesign") |
| `docs/evidence/screenshots/web-app` (8 pictures + `manifest.json`) | Newer web-app screens: pairing success (orbit link), Settings with plan and usage, the organisation page, operator console (Accounts with emails, account details, Organisations, Plans and prices, Audit log) | `apps/site/capture/capture-app.mjs`, workflow `docs-capture` | Web app on `main` |
| `docs/evidence/screenshots/windows-app` (23 pictures) | The whole Windows app test run, in order: every page, states (not set up, approval request, paused, agent keeps stopping), both themes. A "Share an entire drive" confirmation from the test is visible in some frames; that is the test exercising it, not a typical screen | `desktop-ui` workflow (`scripts/desktop-ui-test.ps1`) on a GitHub Windows runner | Windows app on `main` (R64) |

To regenerate the first three: run the `docs-capture` workflow (manual, or a push to `feature/docs-refresh`), decode the pictures it prints in the job log (`@@PNG-BEGIN` ... `@@PNG-END`, base64), and commit them. The Windows pictures come from the `desktop-ui` log the same way (`scripts/fetch-ui-screenshots.sh <sha> <dir>`).

## Older versions (kept as history; do not read these as the current product)

| Folder | What it was | Why it is old |
|---|---|---|
| `owner-console` | Windows owner console, 2026-11-17 (evidence for ef4b025) | Before the console redesign (2026-11-21) and the desktop redesign R64 (2026-11-26); different layout, seven pages, old wording |
| `console-redesign/before`, `console-redesign/after`, `console-redesign/{home,folders,devices}` | Windows console redesign, 2026-11-21 (released as desktop 0.1.13) | Superseded by the desktop redesign R64 (plain-language pass, "Needs your attention", scrolling pages). `before` is the design before 2026-11-21; `after` is the state at 2026-11-21, not the current app |
| `web` | Web app Playwright captures, 2026-11-17 and earlier (desktop Chrome and an emulated phone) | Before the wording changes, plans and organisation, operator console, the pairing orbit link, the sign-in changes and the usability fixes. The `desktop-chrome-*` and `mobile-chrome-emulated-*` pictures are emulation output, not a phone |

A branch `redesign/desktop` (R68) exists with a further, unmerged Windows app redesign. It is **not** shipped and none of its screenshots are used anywhere in this repository.
