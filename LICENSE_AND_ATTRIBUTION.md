# License and Attribution

KAI is released under the **MIT License** (see [`LICENSE`](LICENSE)).

## Upstream lineage

KAI is a derivative work. It descends from two MIT-licensed projects. Their
copyright notices are preserved verbatim in `LICENSE` and must not be removed
from any copy or substantial portion of KAI.

| Layer | Project | Copyright holder(s) | Source |
| --- | --- | --- | --- |
| 1 (original) | **Opensky** | Saad Kamal and Opensky contributors | https://github.com/saadkamal/opensky |
| 2 (fork) | **Jiwa** v0.9.3 (commit `f5d6ffb`) | Aryabandhu and Yashu Developer | https://github.com/AryaBandhu/jiwa |
| 3 (this work) | **KAI** | Muhammad Abu-Bakar | https://github.com/MuhammadAbuBakar69/kai |

The upstream git history is retained in this repository (remote `upstream`)
so every inherited line can be traced with `git blame`.

## Original versus modified components

Measured against Jiwa v0.9.3 (`f5d6ffb`):

| Category | Status | Detail |
| --- | --- | --- |
| Electron main process, IPC, window management | **Upstream, rebranded** | Behaviour unchanged. Product name and identifiers changed. |
| Windows/macOS control adapters (`app/controls/*`, `app/native.js`) | **Upstream, rebranded** | Behaviour unchanged. |
| Voice pipeline, wake-word engine, speech | **Upstream, modified** | Wake phrase prefix extended to "KAI" (`app/commands.js`). |
| Gemini Live client (`app/gemini*.js`) | **Upstream, rebranded** | Official Google Gen AI SDK layer is added by KAI (see below). |
| Existing test suite | **Upstream, rebranded** | 979 upstream tests retained. |
| Icons, logo, activation animation | **Original to KAI** | Supplied by Muhammad Abu-Bakar. |
| `test/kai-wake-prefix.test.js` | **Original to KAI** | |
| `tools/rebrand.py` | **Original to KAI** | |
| Documentation set in `docs/` | **Original to KAI** | Written for KAI; facts about upstream are cited. |

Files marked "rebranded" were changed by a scripted rename of product strings
(`tools/rebrand.py`). Upstream attribution strings, upstream repository URLs and
paths inside the pinned third-party test snapshot are deliberately excluded
from that rename.

### Pinned test fixtures

`scripts/reference-data.js` and `test/language-guides.test.js` refer to a
pinned snapshot of Opensky at commit `8ffbe2c883efc585fba64ecfbaec617b4bfb1991`.
They intentionally keep the original Opensky names, because they address files
in that third-party repository. The snapshot is downloaded only for development
tests and is excluded from the distributed application.

## Runtime dependencies

Production dependencies (resolved from `package-lock.json`) are all permissively
licensed:

| License | Packages |
| --- | --- |
| MIT | koffi and platform binaries, ws, electron-updater, and others |
| Apache-2.0 | comlink |
| BSD-2-Clause | tesseract-wasm |
| ISC | semver |
| BlueOak-1.0.0 | graceful-fs, sax |
| Python-2.0 | argparse |

Electron and Chromium are distributed under their own licenses, which Electron
Builder bundles with each build (`LICENSES.chromium.html`).

## Brand assets

The KAI name, logo and activation animation are original to this project and
are not covered by the upstream licenses. The Jiwa and Opensky names and marks
belong to their respective owners and are used here only to describe lineage.
