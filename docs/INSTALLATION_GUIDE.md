# Installation Guide

## Windows 10/11 (x64)

1. Download `KAI-Windows-Setup.exe` from Releases, or `KAI-Windows-Portable.zip` for a
   no-install copy.
2. Run it. The build is **unsigned**, so SmartScreen may warn: choose **More info** →
   **Run anyway**.
3. KAI opens the welcome wizard.
4. **Microphone**: allow when Windows asks, or **Settings → Privacy → Microphone**.
5. **Accessibility / control**: KAI types and clicks by sending real input. If Windows
   blocks it, allow the app through your security software.
6. Paste a Google AI Studio key, press **Test connection**, pick a model.
7. Test the microphone, then enable **"Hey KAI"** if you want hands-free wake.

Screenshots are saved under `Pictures\KAI`.

## macOS (Apple silicon)

1. Download `KAI-Mac-AppleSilicon.dmg` and drag KAI into **Applications**.
2. The build is ad-hoc signed and **not notarized**. On first launch, right-click the app →
   **Open**, or allow it under **System Settings → Privacy & Security**.
3. Grant **Microphone**, **Screen Recording** and **Accessibility** when asked. Accessibility
   is required for window management and input; without it, KAI can see but not act.
4. Paste your Google AI Studio key, test the connection, choose a model.

## First run checklist

| Step | Where |
| --- | --- |
| API key | Connections → Add API key |
| Model | Same screen, after the key is accepted |
| Microphone | Voice → Audio input → Test microphone |
| Wake phrase | Voice → Start AI voice after wake → Enable "Hey KAI" (Windows) |
| Approval level | Connections → Approvals |
| Shortcut | Ctrl + Space toggles the floating bar |

## Uninstalling

- **Windows**: Settings → Apps → KAI → Uninstall. Preferences live in
  `%APPDATA%\KAI`; delete it to remove saved settings and the encrypted key.
- **macOS**: move KAI from Applications to the Bin, then remove
  `~/Library/Application Support/KAI`.

Removing the app does not remove saved screenshots.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Google didn't accept this key" | Copy the whole key from AI Studio; it starts with `AIza` |
| "This key can't use that model" | Pick another model from the list |
| "Out of quota" | Check the plan and billing on the Google account |
| No voice replies | Check **Voice** settings and the output device |
| KAI cannot click or type on macOS | Grant **Accessibility** in Privacy & Security, then relaunch |
| Wake phrase not detected (macOS) | Not supported there; use Ctrl + Space or push-to-talk |
