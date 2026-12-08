# MyOrbitDrive

Open the folders you choose on your own Windows PC from your phone or any browser, without putting your files in a cloud drive.

MyOrbitDrive is an **early version**, and it is live:

| | Address |
|---|---|
| Website (product tour, security, services, contact) | <https://myorbitdrive.app> |
| Web app (sign in, pair a PC, browse) | <https://app.myorbitdrive.app> |
| Relay (the service the PC and the browser both connect to) | <https://relay.myorbitdrive.app> |

The repository is named `OrbitDrive`, the product is MyOrbitDrive, and some code, folders and documents still say OrbitDrive.
Exact status, per feature and per requirement: [docs/IMPLEMENTATION_STATE.md](docs/IMPLEMENTATION_STATE.md) and
[docs/evidence/REQUIREMENTS_MATRIX.md](docs/evidence/REQUIREMENTS_MATRIX.md). The specification is
[docs/plans/OrbitDrive_Complete_Build_Plan.md](docs/plans/OrbitDrive_Complete_Build_Plan.md).

## How it works, in plain words

1. You install the small Windows app on your PC and tick the folders you want to share. Nothing else is visible.
2. The app connects **outward** to the relay over HTTPS. No router settings, no port forwarding, no FTP, no remote shell.
3. In the web app you sign in and pair your phone or browser with a one-time code or a QR code. **You approve the pairing on the PC**,
   after checking that the code on both screens matches. When it is approved, the web app shows the PC and the phone joined by an orbit line.
4. You browse the shared folders in a Windows-style file explorer in the browser, preview pictures and PDFs, download files or whole
   folders as a ZIP, and send a file from the PC to your phone's Inbox (right-click a file in Windows, "Send to my phone").
   If the owner switches it on for a folder, a browser can also add files to it (add-only: nothing is overwritten or deleted).
5. You can remove a phone or browser, pause sharing, or stop sharing a folder at any time, on the PC.

## What it is not (the honest limits)

- **Read-only by default.** The PC owner chooses the folders; every new folder and every new browser or phone is approved on the PC. Windows permissions still apply. The app does not run programs on your PC and does not follow links out of a shared folder.
- **The PC must be on, awake and running the app.** There is no cloud copy of your files.
- **The relay passes files through without keeping them**, and it keeps no file or folder names on disk (while a download is open its name is held in memory, for up to an hour). It terminates TLS and can process file bytes in transit, so this is **not end-to-end encryption**, and the product never claims it is.
- **The app never claims a download finished when it cannot know.** A file "handed to your browser" is not the same as "saved on your phone": the browser owns the download, and the Transfers window says so.
- **The Windows app is an unsigned early version.** Windows SmartScreen will warn that the publisher is unknown. Install only files whose checksum you verified ([docs/release/INSTALL.md](docs/release/INSTALL.md)). It updates itself from a signed update feed.
- **AI-assisted review, not an independent audit.** The security review of 2026-11-25 was AI-assisted. An independent review is still a next step. What is knowingly open is listed in [docs/security/accepted-risks.md](docs/security/accepted-risks.md).
- Nothing here has been proven on a physical phone or on a real Windows 11 machine; browser and emulator output is never presented as that. See "Known gaps" in [docs/IMPLEMENTATION_STATE.md](docs/IMPLEMENTATION_STATE.md).

## Plans

Free, Plus and Office. Paid plans are one-time passes for a fixed period (they do not renew by themselves), paid for manually; the Office plan covers one organisation.
The plan limits and ordering are **built but switched off**: during the early version every feature is free and no payment is taken.
Prices, limits and the start date are on the **Services** page of the website ([apps/site/services.html](apps/site/services.html), live at <https://myorbitdrive.app/services>), which is the only place they are stated; they are not repeated here.

## Operator console and organisations

The web app has two account-level areas beyond browsing. **Organisations** (Office plan): the owner invites people with one-time codes and the owner and admins manage members and see counts only (PCs, browsers, what was sent today); members are shown by label, not by email, and nobody sees what a member moved.
**Operator console**: only accounts named in the relay's configuration see it (the platform owner). It shows usage, devices, plans, organisations, orders and an audit log of every change with the reason given, and it shows each account's **email address** so the operator knows whom a change affects (an owner decision, matrix row R65). It never shows file or folder names. A normal account never even downloads the operator code. Design: [docs/design/ADMIN_AND_LICENSING_DESIGN.md](docs/design/ADMIN_AND_LICENSING_DESIGN.md) and [docs/design/ADMIN_CONSOLE_REDESIGN.md](docs/design/ADMIN_CONSOLE_REDESIGN.md).

## Screenshots

Web-app pictures come from the **real web app, gateway and agent** run on a clean GitHub Actions runner with a made-up demo account (`@example.test`) and synthetic sample files, captured in desktop Chrome by [`apps/site/capture`](apps/site/capture) (workflow `docs-capture`). The phone-sized picture is a phone-sized browser window in desktop Chrome, **not a physical phone**. The Windows picture is the Windows app on a GitHub Windows runner, **not a real Windows 11 PC**. Nothing here is a mock-up.

![The web app in desktop Chrome: a picture opened in the Preview window over the file explorer, with the taskbar below](apps/site/assets/shots/desktop-07-preview-image.webp)

![The web app in a phone-sized browser window (browser emulation, not a physical phone): the folder list of a shared folder](apps/site/assets/shots/phone-05-explorer.webp)

![Pairing was just approved: the PC and the phone are joined by an orbit line](docs/evidence/screenshots/web-app/app-01-pairing-success.webp)

![Settings in the web app: an Office-plan organisation with its owner and two members shown by label](docs/evidence/screenshots/web-app/app-03-organisation.webp)

![The operator console, Accounts page: three demo accounts shown by email, plan, organisation and usage, with no file or folder names](docs/evidence/screenshots/web-app/app-04-operator-accounts.webp)

![The Windows app, Devices page in the light theme: one paired device with an option to remove it (captured on a GitHub Windows runner)](apps/site/assets/win/win-devices.webp)

More: the website gallery ([apps/site/gallery.html](apps/site/gallery.html)), the index of every screenshot set and how old each is ([docs/evidence/screenshots/README.md](docs/evidence/screenshots/README.md)), and the capture manifests ([apps/site/assets/shots/manifest.json](apps/site/assets/shots/manifest.json)).

## Repository layout

| Path | What it is |
|---|---|
| `apps/site` | The marketing website (static HTML/CSS/JS, no third-party scripts), its legal pages, its Playwright tests, and `capture/` (reproducible screenshots) |
| `apps/web` | The web app: React + TypeScript + Vite, static, served from Firebase Hosting at `app.myorbitdrive.app` (explorer, previews, transfers, Inbox, pairing, plans, organisation, operator console) |
| `apps/desktop/OrbitDrive.Core` | Local filesystem policy: approved roots, safe path and handle resolution, revisions |
| `apps/desktop/OrbitDrive.Agent` | Per-user background agent: outbound control channel and byte uplink |
| `apps/desktop/OrbitDrive.Desktop` | The Windows app (WPF): Home, Shared folders, Devices, Activity, Settings; built and UI-tested on Windows in CI |
| `apps/desktop/OrbitDrive.ThumbnailHelper` | Separate low-privilege process that makes picture and PDF previews |
| `apps/desktop/OrbitDrive.ShellExtension` | "Send to my phone" entry in the Windows Explorer menu (unsigned, early) |
| `services/gateway` | ASP.NET Core gateway and byte relay (a separate origin from Hosting) |
| `packages/protocol` | The canonical schema; C# and TypeScript models are generated from it |
| `infra/relay` | Relay host scripts, bootstrap, monitor, backup and the self-updating deploy (the live relay) |
| `infra/firebase`, `infra/environments` | Firebase Hosting and rules configuration, environment templates |
| `tools/release` | Release, update-feed and signing helpers |
| `tests` | Contract, unit, gateway, fuzz, soak, performance, relay, real-process integration and fixture projects |
| `scripts` | CI helpers: audits, licence and secret checks, `dev-start.mjs`, the Windows UI test, web deploy |
| `docs` | Plan, architecture and threat model, design notes, operations, release notes, evidence and continuation state |
| `security` | Audit exceptions file read by the security gate |

## Run it locally (development identities only)

Requires the .NET 10 SDK and Node 22.

```sh
dotnet build OrbitDrive.slnx -c Release                # the WPF project builds on Windows only: dotnet build apps/desktop/OrbitDrive.Desktop
node --test tests/integration/slice.test.mjs          # real gateway + agent: pairing, ranges, revocation, large file (ORBIT_LARGE_MIB=1024 for the 1 GiB case)

# Manual run
export ASPNETCORE_ENVIRONMENT=Development OrbitDrive__DevIdentity__Enabled=true \
       OrbitDrive__DevIdentity__Secret=$(openssl rand -hex 32) OrbitDrive__AllowedWebOrigins__0=http://localhost:5173
(cd services/gateway/OrbitDrive.Gateway && dotnet run -c Release -- --urls http://127.0.0.1:5199) &
dotnet run -c Release --project apps/desktop/OrbitDrive.Agent -- roots add "My Share" /path/to/folder
dotnet run -c Release --project apps/desktop/OrbitDrive.Agent -- run --gateway http://127.0.0.1:5199 --web-origin http://localhost:5173
#   then type:  pair   (prints the pairing link and code)   approve | deny | pause | resume | quit
(cd apps/web && npm ci && VITE_GATEWAY_URL=http://127.0.0.1:5199 VITE_AUTH_MODE=dev npx vite --mode e2e)
```

On Windows PowerShell use `$env:NAME = "value"` instead of `export`. For the gateway and the web app together (development identity, `127.0.0.1` only): `node scripts/dev-start.mjs`, then start the agent as it prints.
A gateway with development identities switched on is not real authentication and a production gateway refuses to start with them: never expose one.

Other checks:

```sh
node packages/protocol/generate.mjs                    # regenerate models after editing packages/protocol/schema/protocol.schema.json (CI runs it with --check)
dotnet test tests/<area>/<project>                     # C# unit tests (needs nuget.org)
(cd apps/web && npm ci && npx tsc --noEmit && npx vitest run && npx playwright test)
(cd apps/site && npm ci && npx playwright test)        # the website (PW_LOCAL_CHROME=1 uses an installed Chrome)
```

## Testing and CI

Every push to `main` or a `feature/**` branch runs GitHub Actions. The seven required workflows are **contracts, security, gateway, desktop, desktop-ui** (the real WPF app driven through Windows UI Automation on a Windows runner), **integration** (real gateway and agent processes) and **web** (Playwright in five browser projects); **site** tests the website (accessibility, no third-party requests, keyboard, reduced motion, wording guard). `deploy-web` publishes the web app and website after `main` is green.
Work happens on `feature/**` branches. **`main` is only fast-forwarded to a commit whose workflows are all green**; there are no force pushes, and nothing is deployed to Firebase, changed in DNS, signed or published without the owner's say-so.
Other workflows: `fuzz`, `nightly-soak`, `relay-monitor`, `relay-probe`, `release-candidate`, `desktop-release`, `relay-release`, and the manual `docs-capture` that regenerates the screenshots.
Per-phase evidence (commit, run ids, counts) is in [docs/evidence/phase-evidence.md](docs/evidence/phase-evidence.md).

## Documents

- State and plan: [docs/IMPLEMENTATION_STATE.md](docs/IMPLEMENTATION_STATE.md), [docs/evidence/REQUIREMENTS_MATRIX.md](docs/evidence/REQUIREMENTS_MATRIX.md), [docs/evidence/COMPLETION_AUDIT.md](docs/evidence/COMPLETION_AUDIT.md), [docs/plans/OrbitDrive_Complete_Build_Plan.md](docs/plans/OrbitDrive_Complete_Build_Plan.md)
- Security: [SECURITY.md](SECURITY.md), [docs/architecture/threat-model.md](docs/architecture/threat-model.md), [docs/security/accepted-risks.md](docs/security/accepted-risks.md), [docs/security/dependency-licences.md](docs/security/dependency-licences.md)
- Architecture and design: [docs/architecture/architecture.md](docs/architecture/architecture.md), [docs/architecture/decisions.md](docs/architecture/decisions.md), [docs/design/](docs/design/)
- Operations: [docs/operations/relay.md](docs/operations/relay.md), [docs/operations/runbooks.md](docs/operations/runbooks.md), [docs/operations/windows-shell.md](docs/operations/windows-shell.md)
- Release and support: [docs/release/INSTALL.md](docs/release/INSTALL.md), [docs/release/TROUBLESHOOTING.md](docs/release/TROUBLESHOOTING.md), [docs/release/SUPPORT_MATRIX.md](docs/release/SUPPORT_MATRIX.md), [docs/release/OWNER_HANDOFF.md](docs/release/OWNER_HANDOFF.md)
- Brand and site: [docs/branding/BRAND_GUIDE.md](docs/branding/BRAND_GUIDE.md), [docs/branding/SITE_NOTES.md](docs/branding/SITE_NOTES.md)

## Security reports and contact

Report vulnerabilities privately to the repository owner (a GitHub security advisory on this repository); see [SECURITY.md](SECURITY.md).
MyOrbitDrive is operated by Nisar Ahmad, Fateh Jang, Attock, Punjab, Pakistan. Support: [support@myorbitdrive.app](mailto:support@myorbitdrive.app), phone and WhatsApp +92 321 8554745 (replies within 24 hours, Pakistan time), as on the [contact page](apps/site/contact.html).
