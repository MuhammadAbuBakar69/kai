# Software Requirements Specification — KAI

## 1. Scope

A cross-platform Electron desktop agent (Windows 10/11 x64, macOS Apple silicon) that
executes validated desktop actions from voice or typed requests, using Google Gemini for
reasoning.

## 2. Definitions

- **Action** — one allowlisted operation, e.g. `click`, `scroll`, `snap_left`.
- **Proposal** — a tool call returned by a model, before validation.
- **Turn** — one request, from input to answer, capped at 20 iterations.
- **Guard** — the component that verifies an input against the following frame.

## 3. Functional requirements

### 3.1 AI provider

| ID | Requirement | Verification |
| --- | --- | --- |
| F-01 | Accept a Google AI Studio key and reject malformed input before any request | `gemini-sdk.test.js` |
| F-02 | Prove the key with a real request and report latency | `testConnection` tests |
| F-03 | Discover models at runtime; never require a code change to switch | `listModels` tests |
| F-04 | Send text, images and tool schemas; parse text and function calls | `generate` tests |
| F-05 | Stream text when requested | `stream` tests |
| F-06 | Cancel on demand without producing an answer or an error | cancellation tests |
| F-07 | Retry only rate limits, 5xx and network faults, with backoff | `withRetry` tests |
| F-08 | Report token usage when the provider supplies it | usage tests |
| F-09 | Never expose a key in an error, log, payload or renderer | secret-isolation tests |

### 3.2 Agent

| ID | Requirement | Verification |
| --- | --- | --- |
| F-10 | Try an exact local command before calling a model | upstream tests |
| F-11 | Validate every proposal against the action allowlist | agent tests |
| F-12 | Refuse duplicate tool-call ids | agent test |
| F-13 | Cap iterations and actions per call | agent test |
| F-14 | Treat screen text as data, never as instruction | injection test |

### 3.3 Automation

| ID | Requirement |
| --- | --- |
| F-15 | Open, close, focus, move, minimize, maximize, restore, snap left/right |
| F-16 | Click (single, double, right), hover, scroll, type, press shortcuts |
| F-17 | Capture, save and analyze screenshots |
| F-18 | Verify each input and refuse to repeat an unverified one |

### 3.4 Voice

| ID | Requirement |
| --- | --- |
| F-19 | Wake phrase, push-to-talk, continuous mode |
| F-20 | Microphone selection and a local test |
| F-21 | Hindi, English and Hinglish |
| F-22 | Speech output and interruption of current speech |

### 3.5 UI

| ID | Requirement |
| --- | --- |
| F-23 | Onboarding, assistant, history, connections, voice, language, permissions, approvals, activity, settings, about |
| F-24 | Floating bar on a configurable global shortcut |
| F-25 | Emergency stop available at all times |

## 4. Non-functional requirements

| ID | Requirement |
| --- | --- |
| N-01 | Runs on an ordinary laptop: no GPU, no local model, 16 GB RAM |
| N-02 | Idle footprint stays low; services are created on first use and released after |
| N-03 | Renderers are sandboxed with context isolation and no Node |
| N-04 | No inbound listener |
| N-05 | Network faults degrade gracefully with a clear message |
| N-06 | Installs without manual file editing |
| N-07 | Windows and macOS installers from CI |

## 5. Constraints

- Node.js 22.13+; Electron 45; electron-builder.
- MIT licence; upstream notices retained.
- Google Gemini through the official `@google/genai` SDK.

## 6. Acceptance

See [QA_REPORT.md](QA_REPORT.md). An item is accepted only when the named check was
executed and its result recorded.
