# KAI — Project Overview

KAI is a desktop AI agent for **Windows 10/11 (x64)** and **macOS (Apple silicon)**, written
with Electron. You speak or type a request; KAI looks at your screen, decides what to do,
and performs it on the desktop.

## Purpose

Most "AI desktop assistant" projects stop at a chat window. KAI's job is to finish the task:
open the app, arrange the windows, find the right button, click it, type the note, save the
screenshot. Google Gemini is the reasoning engine. Everything that touches the operating
system goes through KAI's own validated automation layer.

## Who it is for

People who work on a laptop all day and want to say "open Chrome and VS Code side by side",
"scroll down", "take a screenshot", or "explain what is on my screen" instead of doing it by
hand. KAI supports **Hindi, English and Hinglish** because that is how its first users speak.

## What exists today

| Area | Implementation |
| --- | --- |
| Desktop runtime | Electron, 126 modules under `app/` (36,315 lines) |
| UI | 9 windows (bar, dashboard, setup, island, pulse, menu, coach, helper, overlay) |
| Agent loop | Screenshot → model → one validated tool call → act → repeat (max 20 iterations) |
| Action surface | 18 allowlisted actions, at most 8 per model call |
| AI providers | Google Gemini (official `@google/genai` SDK, primary), plus the upstream OpenAI, OpenRouter, Vercel, DeepSeek, TrustedRouter, ChatGPT and local-model paths |
| Voice | Wake phrase, push-to-talk, continuous mode, local transcription, speech out |
| Platform automation | Windows (UI Automation / SendInput / koffi) and macOS (Accessibility / CGEvent, worker thread) |
| Storage | OS keychain via Electron `safeStorage`; JSON preferences; encrypted journals |
| Tests | 1033 tests in 94 files |

## What KAI does not do

- It is not a chatbot wrapper: every supported command maps to a validated desktop action.
- It does not run shell commands, arbitrary code, or model-generated scripts. There is no
  action for that, and the allowlist rejects unknown actions.
- It does not send your screen or voice anywhere until you start a session.
- It does not train on your data. Requests go to the provider you configure.

## Key documents

[Reverse engineering](REVERSE_ENGINEERING.md) · [Architecture](SOFTWARE_ARCHITECTURE.md) ·
[Gemini integration](GEMINI_INTEGRATION.md) · [Security](SECURITY_REQUIREMENTS.md) ·
[Threat model](THREAT_MODEL.md) · [Test strategy](TEST_STRATEGY.md) ·
[QA report](QA_REPORT.md) · [Build and release](BUILD_AND_RELEASE.md)
