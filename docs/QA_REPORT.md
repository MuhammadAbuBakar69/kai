# QA Report

Date: 2026-12-21. Environment: Linux x86_64 sandbox, Node 22.24.0, npm 10.8.2,
Electron 45.7.0 under Xvfb 1920×1080.

This report separates what was **executed** from what was **not**. Nothing here is inferred
from a successful build.

## 1. Automated suite — PASS

```
node --test
# tests 1033   # pass 1020   # fail 0   # skipped 13   (duration ~11 s)
```

| Suite | Tests | Result |
| --- | --- | --- |
| Upstream Jiwa suite (retained) | 979 | pass |
| Rebrand and wake-prefix regression (`test/kai-wake-prefix.test.js`) | 3 | pass |
| Gemini provider (`test/gemini-sdk.test.js`) | 27 | pass |
| Gemini agent + security (`test/gemini-agent.test.js`) | 18 | pass |
| Secret isolation (`test/kai-secret-isolation.test.js`) | 5 | pass |
| Lockfile policy incl. reviewed-hook pin | 5 | pass |

Baseline for comparison: unmodified upstream Jiwa v0.9.3 on the same machine reported
979 tests, 966 pass, 0 fail, 13 skipped. KAI adds 54 tests and keeps zero failures.

## 2. Mutation checks — PASS

Security tests were verified to fail when the protection is removed (see
[TEST_STRATEGY](TEST_STRATEGY.md#mutation-checks)). Restored afterwards; suite green.

## 3. Real Electron launch and isolation — PASS (Linux)

`xvfb-run -a node scripts/start.js scripts/kai-launch-check.js --no-sandbox`

For `bar.html` with the real `preload.js`:

- no `require`, `process`, `Buffer`, `module` in the renderer — **ok**
- `ipcRenderer` not exposed — **ok**
- `Function("return process")()` yields no Node process — **ok**
- no Jiwa/Opensky branding in the rendered DOM — **ok**
- no API-key pattern in the rendered DOM — **ok**
- no renderer errors — **ok**

`setup.html` loads but its first paint waits on IPC that only the real main process
provides, so the harness stalls there. The isolation assertions above were therefore
proven on the bar window, not on all nine. This is a limitation of the harness, not a
passing result for the other eight.

## 4. Dependency audit — PASS

```
npm audit --include=dev --include=optional --include=peer --audit-level=moderate
found 0 vulnerabilities
npm audit signatures
304 packages have verified registry signatures
52 packages have verified attestation
```

## 5. Not verified — do not assume

| Item | Why | How to verify |
| --- | --- | --- |
| A live Gemini call with a real key | No key is available in this environment; all provider tests use a faked SDK | Paste a key in **Connections**, press **Test connection** |
| Windows app launch, window management, keyboard/mouse automation | No Windows machine or runner was available | Run the `scripts/check-*.js` desktop checks on Windows (`TESTING.md`) |
| macOS launch, Accessibility permission, automation | No macOS machine or runner was available | Run `npx electron-builder --mac` and the checks on macOS |
| Installer / portable zip / dmg / zip artefacts | ~~Produced only by the GitHub Actions runners~~ **Now built:** v0.1.0 published by CI (Setup.exe 131 MB, portable ZIP 166 MB, dmg 135 MB, zip 131 MB), manifest checksums verified | Inspect the release assets |
| First-run wizard end to end | Needs the real main process and a key | Install a build and walk the wizard |
| Wake word on Windows | Requires `System.Speech` on Windows | **Voice → Enable "Hey KAI"** |
| Long-run resource usage on a 16 GB laptop | No such hardware here | Measure idle and active memory |

## 6. Known limitations

1. **Wake word is Windows-only.** Upstream implements it with Windows `System.Speech`
   (`app/wake.ps1`). On macOS the wake phrase is not available; use **Ctrl + Space** or
   push-to-talk. This was not changed.
2. **Signing.** Builds are unsigned (Windows) and ad-hoc signed but not notarized (macOS).
   No claim of signing or notarization is made.
3. **Rebrand is scripted.** 84 of 152 `app/` files were modified, almost entirely string
   replacement. Behaviour is unchanged where the suite says so, but human review of the
   branding diff is still worthwhile.
4. **Two upstream layers.** Jiwa sits on Opensky; both notices are preserved and the
   pinned test fixture paths deliberately keep the Opensky names.
5. **macOS Intel** is not built. Only Apple silicon is targeted.

## 7. Release build (added after the first tag)

Run `50877730847`: `release`, `windows`, `mac` and `publish` all succeeded. The draft-until-verified gate undrafted v0.1.0 only after every expected asset was present and non-empty. Two CI faults were found and fixed: a flaky `hdiutil` eject during dmgbuild (now retried), and `latest-mac.yml` describing the dmg instead of the zip (zip is now built last).

## 8. Verdict

The rebrand, the Gemini provider, the safety layer and the test suite are verified on
Linux. The application is **not** yet verified on Windows or macOS hardware, and no
installer has been produced in this environment. Treat it as a release candidate.
