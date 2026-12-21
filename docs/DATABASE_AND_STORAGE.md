# Database and Storage

KAI has no server and no SQL database. Everything is local to the machine.

## Where data lives

| Data | Location | Protection |
| --- | --- | --- |
| Preferences | `app.getPath("userData")/config.json` | Plain JSON (no secrets) |
| API keys | Same config file, in dedicated slots (`geminiSecret`, `secret`, `routerSecret`, …) | Encrypted with Electron `safeStorage` (Keychain / DPAPI / libsecret), base64 in the file |
| Conversation history | In memory per session, trimmed to 8 turns | Never written to disk |
| Activity journal | `journal.js`, encrypted store | Cleared when the provider changes |
| Saved screenshots | `Pictures/KAI` (Windows) or the user's chosen folder | Left on disk after quitting; the user is told |
| Task/plan state | `task-plan.js`, `workspace.js` | Local files |
| Update cache | electron-updater's own directory | — |

## Key storage format

`saveConfig()` writes `safeStorage.encryptString(key)` as base64 into a provider-specific
slot. `readKey()` decrypts in the main process only. For the custom-gateway slot, the stored
value is prefixed with the base URL it belongs to, so a key is never sent to a different
host after the URL changes.

Properties verified by test (`test/kai-secret-isolation.test.js`):

- the plaintext key never appears in the saved config;
- `credentials()` returns `{saved: boolean, env: null}` and nothing else;
- if OS encryption is unavailable, saving is refused rather than storing plaintext;
- `takeProviderEnvironment()` strips every `*_API_KEY` from the environment handed to
  helper processes.

## What is never stored

- Audio recordings.
- Screenshots taken for reasoning (only explicit "take a screenshot" saves a file).
- Model reasoning (`thought` parts are dropped on arrival).
- Any key in a log line (redaction is applied in the SDK layer).

## Retention and reset

Changing provider clears the journal and desktop sharing flags. Deleting the app data
directory removes preferences and the encrypted key. Screenshots already saved stay until
the user deletes them.
