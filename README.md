<div align="center">

<h1><img src="assets/icon.svg" width="46" align="middle" alt="" /> KAI</h1>

**KAI — Personal AI Desktop Agent**

Control your Windows PC or Mac by voice, in **Hindi, English or Hinglish**, with **Google Gemini** as the intelligence.

[![Windows and macOS](https://img.shields.io/badge/OS-Windows%2010%2F11%20%2B%20macOS-0e7490?style=flat-square)](#platform-support)
[![MIT license](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-1033%20%C2%B7%200%20failing-19786c?style=flat-square)](#verification-status)

</div>

KAI listens, looks at your screen when you ask it to, and carries out what you ask:
opening apps, arranging windows, clicking the right control, typing, scrolling and
saving screenshots. It runs as a normal desktop app. Your API key stays on your
machine, encrypted by the operating system.

## Download

**[Latest release](https://github.com/MuhammadAbuBakar69/kai/releases/latest)** — v0.1.0, built by CI on Windows and macOS runners.

| Platform | Installer | Portable |
| --- | --- | --- |
| Windows 10/11 x64 | [KAI-Windows-Setup.exe](https://github.com/MuhammadAbuBakar69/kai/releases/latest/download/KAI-Windows-Setup.exe) (131 MB) | [KAI-Windows-Portable.zip](https://github.com/MuhammadAbuBakar69/kai/releases/latest/download/KAI-Windows-Portable.zip) (166 MB) |
| macOS Apple silicon | [KAI-Mac-AppleSilicon.dmg](https://github.com/MuhammadAbuBakar69/kai/releases/latest/download/KAI-Mac-AppleSilicon.dmg) (135 MB) | [KAI-<version>-mac-arm64.zip](https://github.com/MuhammadAbuBakar69/kai/releases) (131 MB) |

Exact asset names in the release: `KAI-<version>-win-x64-Setup.exe`,
`KAI-<version>-win-x64.zip`, `KAI-<version>-mac-arm64.dmg`, `KAI-<version>-mac-arm64.zip`,
plus the friendly copies `KAI-Windows-Setup.exe`, `KAI-Windows-Portable.zip` and
`KAI-Mac-AppleSilicon.dmg`. `<version>` is the release version, currently `0.1.0`.

The Windows build is **unsigned** and the macOS build is ad-hoc signed and **not
notarized**, so both need the usual first-launch confirmation. See
[docs/guide.md](docs/guide.md) for the steps.

These installers were produced and checksum-verified by the release workflow. They have
**not** been hand-tested on Windows or macOS hardware by the maintainer; see
[Verification status](#verification-status).

## What KAI does

- **Voice control** — wake phrase ("Hey KAI"), push-to-talk and continuous mode, with
  microphone selection and a local microphone test.
- **Desktop control** — open and close apps, switch, minimize, maximize, arrange side
  by side, resize and move windows; click, move, scroll, type and press shortcuts.
- **Vision** — captures the screen only after you authorize it, then asks Gemini what
  is visible and which control to use.
- **Gemini** — text, image understanding, structured tool calling, streaming,
  cancellation, model discovery and usage tracking, through the official
  [`@google/genai`](https://www.npmjs.com/package/@google/genai) SDK.
- **Approvals** — sending, uploading, deleting, purchases, submitting forms, terminal
  commands and system changes can require your confirmation.

**Ctrl + Space** toggles the floating bar. **Esc** stops the current task.

## Set up Gemini

1. Get a key from [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Open **Connections → Add API key** and paste it. KAI tests the connection and lets
   you pick a model; the list comes from Google, so it is never hardcoded.
3. On Windows, open **Voice**, choose **Start AI voice after wake**, then **Enable "Hey KAI"**.

Keys are encrypted with Electron `safeStorage` (Keychain / DPAPI) and never reach the
renderer. For development only, `GEMINI_API_KEY` may be set in the environment.

## Security model

- Every window runs sandboxed with context isolation and no Node integration, behind a
  strict preload bridge and an IPC allowlist.
- The model never gets operating-system access. It returns a *proposed* action plan,
  which is validated against a fixed allowlist before anything runs.
- Text on websites, documents and screenshots is **untrusted data**, never an
  instruction. A page telling KAI to run a command cannot widen its permissions.
- API keys are redacted from errors and logs.

See [SECURITY.md](SECURITY.md), [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) and
[docs/SECURITY_REQUIREMENTS.md](docs/SECURITY_REQUIREMENTS.md).

## Build from source

Requires [Node.js 22.13+](https://nodejs.org/) and Git.

```bash
git clone https://github.com/MuhammadAbuBakar69/kai.git
cd kai
npm ci
npm test                    # 1033 tests
npm start                   # run KAI in development
npx electron-builder --win  # Windows installer into dist/
npx electron-builder --mac  # macOS dmg/zip, run this on macOS
```

## Verification status

Honest state of this repository. Anything not listed as verified has not been run.

| Area | Status |
| --- | --- |
| Full test suite (1033 tests) | **Verified** — 1020 pass, 0 fail, 13 skipped on Node 22.24, Linux |
| Gemini provider (key checks, errors, retries, streaming, tools) | **Verified** offline with a faked SDK (49 tests) |
| Agent safety: action allowlist, duplicate-call guard, prompt injection, secret redaction | **Verified**, and mutation-tested to fail when a guard is removed |
| Renderer isolation in real Electron (9 windows, Xvfb) | **Verified** on Linux |
| Secrets never reach the renderer | **Verified** by test |
| Real Gemini API call with a live key | **Not verified** — needs a key; use the connection test |
| Windows and macOS installers built | **Verified** — v0.1.0 published by CI: Setup.exe, portable ZIP, dmg and zip; manifest checksums re-verified |
| First run, automation and permissions on real Windows/macOS hardware | **Not verified** — no such machine was used; CI only builds and checksums the artefacts |

## Lineage and attribution

KAI is a derivative of **Jiwa** v0.9.3 by Aryabandhu and Yashu Developer, which is itself
a fork of **Opensky** by Saad Kamal and Opensky contributors. Both are MIT licensed and
their notices are preserved in [LICENSE](LICENSE). See
[LICENSE_AND_ATTRIBUTION.md](LICENSE_AND_ATTRIBUTION.md) for exactly what is upstream and
what KAI changed, and [docs/REVERSE_ENGINEERING.md](docs/REVERSE_ENGINEERING.md) for the
architecture audit.

## Documentation

[Project overview](docs/PROJECT_OVERVIEW.md) ·
[Reverse engineering](docs/REVERSE_ENGINEERING.md) ·
[Architecture](docs/SOFTWARE_ARCHITECTURE.md) ·
[Gemini integration](docs/GEMINI_INTEGRATION.md) ·
[Security](docs/SECURITY_REQUIREMENTS.md) ·
[Threat model](docs/THREAT_MODEL.md) ·
[Testing](TESTING.md) ·
[Build and release](docs/BUILD_AND_RELEASE.md) ·
[Installation](docs/INSTALLATION_GUIDE.md) ·
[Desktop guide](docs/guide.md) ·
[Contributing](CONTRIBUTING.md) ·
[Changelog](CHANGELOG.md)

## License

MIT. Copyright © 2026 Muhammad Abu-Bakar, with upstream copyrights retained.
