# Build and Release

## Prerequisites

- Node.js 22.13+ (the repo is tested on 22.24 and CI uses Node 24)
- Git
- Windows builds on Windows, macOS builds on macOS (electron-builder cannot cross-build dmg)

## Local development

```bash
npm ci
npm test
npm start
```

`npm start` runs `scripts/start.js`, which launches Electron and exits with its code.

## Packaging

```bash
npx electron-builder --win --x64      # NSIS installer + zip
npx electron-builder --mac --arm64    # dmg + zip (on macOS)
npx electron-builder --dir            # unpacked, for inspection
```

Artifacts land in `dist/`. `afterPack` runs `scripts/verify-package.js`, which fails the
build if the packaged app is missing files it needs.

## Artefact names

| Platform | Pattern |
| --- | --- |
| Windows installer | `KAI-<version>-win-x64-Setup.exe` |
| Windows portable | `KAI-<version>-win-x64.zip` (copied to `KAI-Windows-Portable.zip`) |
| macOS dmg | `KAI-<version>-mac-arm64.dmg` (copied to `KAI-Mac-AppleSilicon.dmg`) |
| macOS zip | `KAI-<version>-mac-arm64.zip` |

## Release workflow

`.github/workflows/release.yml` runs on a `v*` tag or manually.

1. **release** — creates a **draft** release, asserting the tag equals `v` + `package.json` version.
2. **windows** — `windows-latest`: `npm ci`, build, `verify-update.js win32 x64`, upload.
3. **mac** — `macos-15-intel`: `npm ci`, add the arm64 native module, build arm64 dmg/zip
   with `-c.mac.identity=-`, `verify-update.js darwin arm64`, upload.
4. **publish** — re-reads the release and fails unless every expected asset is present and
   non-empty, then undrafts it.

The draft-until-verified pattern is inherited from upstream and kept deliberately: a
half-uploaded release is never visible.

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Signing

| Platform | State |
| --- | --- |
| Windows | Unsigned. Add a certificate and set `CSC_LINK` / `CSC_KEY_PASSWORD` |
| macOS | Ad-hoc signed, **not notarized**. Add a Developer ID and notarization credentials |

No build is described as signed or notarized unless a certificate was actually used. The
workflow sets `CSC_IDENTITY_AUTO_DISCOVERY: "false"` so it cannot silently pick a partial
identity.

## Auto-update

`app/updates.js` resolves the repository from `package.json` (`MuhammadAbuBakar69/kai`) and
reads GitHub Releases. Version strings must be plain `X.Y.Z`, because
`versionPattern` rejects pre-release suffixes; a version like `1.0.0-alpha.1` would be
ignored by the updater.
