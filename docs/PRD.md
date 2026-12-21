# Product Requirements Document — KAI

## Problem

Controlling a desktop by voice is either a toy (one command, one app) or a script with no
understanding. People want to say what they want and have the machine do it, including the
boring middle part: finding the right window, the right button, the right field.

## Goals

1. Finish real desktop tasks from a spoken or typed request, on Windows and macOS.
2. Feel instant for common commands (local matching before any model call).
3. Be safe by construction: the model proposes, KAI validates, the user can stop or approve.
4. Keep the user's key and screen on their machine except to the provider they chose.
5. Run on an ordinary laptop with no GPU and no local model download.

## Non-goals

- A general coding agent or terminal agent.
- A cloud service or a team product.
- Running arbitrary generated code.

## Users

| User | Need |
| --- | --- |
| Developer on a laptop | Open tools, arrange windows, dictate notes, ask what is on screen |
| Hindi/Hinglish speaker | Speak naturally rather than in English commands |
| Privacy-sensitive user | Keys local, sessions explicit, analytics opt-in |

## Requirements

### Must have

| ID | Requirement |
| --- | --- |
| P-01 | Wake phrase, push-to-talk and continuous voice modes |
| P-02 | Hindi, English and Hinglish recognition |
| P-03 | Open/close/switch/arrange/resize windows |
| P-04 | Click, move, scroll, type, shortcuts |
| P-05 | Screenshot capture, save and vision analysis |
| P-06 | Gemini via the official SDK, with key onboarding and model choice |
| P-07 | Approval levels and an always-available stop |
| P-08 | Encrypted key storage; no key in the renderer |
| P-09 | Windows and macOS installers from CI |
| P-10 | First-run wizard with no manual file editing |

### Should have

| ID | Requirement |
| --- | --- |
| P-11 | OCR/label reading for controls without accessible names |
| P-12 | Conversation follow-ups ("what did I just ask?") |
| P-13 | Activity history and permission review screens |
| P-14 | Usage and token tracking per session |

### Won't have (this release)

| ID | Item |
| --- | --- |
| P-15 | Local LLM bundled |
| P-16 | Multi-user or team features |
| P-17 | Shell command execution |

## Success criteria

- A new user reaches a working assistant without editing a file.
- Common commands work with no model call.
- No security test can be made to pass with the guard removed.
- Every claim in the QA report names an executed check.

## Release plan

`0.1.0` — rebranded foundation, Gemini SDK provider, security hardening, docs, CI.
Later — Windows/macOS verification on hardware, signing, wake word on macOS.
