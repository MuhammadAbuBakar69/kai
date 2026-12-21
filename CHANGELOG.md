# Changelog

All notable changes to KAI. This project follows [Semantic Versioning](https://semver.org/).
Version strings must be plain `X.Y.Z` because the updater rejects pre-release suffixes.

## [0.1.0] — 2026-12-21

First KAI release: the Jiwa v0.9.3 foundation, rebranded, with a new Gemini provider.

### Added

- **Gemini provider on the official `@google/genai` SDK** (`app/ai-provider.js`,
  `app/gemini-sdk.js`, `app/gemini-agent.js`): key validation, live model discovery,
  connection testing, text, vision, tool calling, streaming, cancellation, usage tracking,
  structured retries with `retryDelay` support, and secret redaction.
- **Provider abstraction** with a capability contract and stable error codes, so another
  provider is a new file rather than a change to the automation layer.
- **KAI identity**: new icon set (png/ico/icns/tray) and in-app mark from the supplied
  artwork, `app.kai.desktop`, KAI installer and shortcut names, `KAI-<version>-…` artefacts.
- **KAI wake prefix** in `commands.js`, accepting "hey kai", "hi kai", "okay kai", "kai",
  and common transcriptions ("k a i", "k.a.i.", "kay", "ky").
- 54 new tests: Gemini provider (27), agent and security (18), secret isolation (5),
  lockfile policy (1), wake prefix (3).
- Documentation set: overview, reverse engineering, architecture, system design, Gemini,
  API, storage, PRD, BRD, SRS, security requirements, threat model, test strategy, QA report,
  build and release, installation, contributing, licence and attribution.

### Changed

- `google` connection now goes through the SDK instead of Gemini's OpenAI-compatible
  endpoint; key checks use the SDK's connection test.
- Model list for Google is discovered from the API instead of a fixed array.
- Default Google model is `gemini-4-neon` (documented current model); it remains editable.
- `LICENSE` adds the KAI copyright above the retained upstream notices.
- `package.json`: name, product, version, author, repository, publish target
  (`MuhammadAbuBakar69/kai`), NSIS shortcut and uninstall names, macOS category and usage
  descriptions.

### Fixed

- The wake-prefix regex still matched the retired two-word product name, so commands
  prefixed with "Hey KAI" were not stripped. Now handled, with regression tests.
- Lockfile policy: the reviewed `protobufjs` postinstall (from `@google/genai`) is allowed
  by exact path only; any other new install hook still fails.

### Security

- Action allowlist, duplicate-call guard and prompt-injection defences are covered by tests
  that were mutation-verified to fail when the guard is removed.
- Keys are proven never to reach a renderer, a config file in plaintext, or a helper
  process environment.

### Known limitations

- Wake word is Windows-only (upstream implementation uses Windows `System.Speech`).
- Windows builds are unsigned; macOS builds are ad-hoc signed and not notarized.
- Windows and macOS automation, installers and first run are **not** verified by this
  repository's author; see the QA report.

## Upstream

KAI is derived from **Jiwa v0.9.3** (commit `f5d6ffb`) by Aryabandhu and Yashu Developer,
which is a fork of **Opensky** by Saad Kamal and Opensky contributors. Both are MIT licensed;
their notices are retained in [LICENSE](LICENSE). Upstream release notes are kept in
`releases/` for provenance.
