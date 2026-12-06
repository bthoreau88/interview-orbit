# Real-microphone test (BTHOR-19, GitHub issue #3)

**Date:** 2026-12-06 · **Site:** https://bthoreau88.github.io/interview-orbit/ (development build) · **API:** https://interview-orbit-api.onrender.com (Render)

Every run used a physical microphone and my own voice. These were short, real takes recorded during a work break, so the answers are cut off and are not full practice answers. The point was to prove the record → transcribe → measure path works on real hardware.

| Browser | Device / mic | Permission prompt | Recording length (measured) | Transcript | Fillers found | Result |
|---|---|---|---|---|---|---|
| Chrome 158, Windows 11 | Laptop, Microphone Array (Intel Smart Sound) | Chrome's site prompt: *Allow while visiting the site / Allow this time / Never allow* | about 22 s | Live transcription | 5 (um 4, uh 1) | PASS |
| Edge 150, Windows 11 | Same laptop mic | Edge's site prompt | 00:22 | Live transcription | 1 (um 1) | PASS |
| Chrome for iPhone (iOS) | iPhone, built-in mic | iOS system prompt *Allow "Chrome" to access your microphone?*, then the browser's site prompt | 00:55 | Live transcription | 9 (um 8, uh 1), 143 words | PASS |

**How the desktop runs were done:** a small script opened each browser at the record page and clicked Start recording. Then I clicked Allow myself and talked. The script also stopped the recording, chose Transcribe and took the screenshots. The phone run was done entirely by hand, with an iOS screen recording.

## Findings
- **No Windows-specific permission quirks.** In both browsers the prompt appeared once, and recording started as soon as I allowed it. The "Waiting for permission…" state shows while the prompt is open.
- **iPhone asks twice on the first visit.** iOS asks whether Chrome may use the microphone, then the browser asks for the site. Both prompts appeared and recording worked after both were allowed. Planned device was Android Chrome; I don't have an Android phone, so the phone test used Chrome on iPhone instead.
- The hosted API transcribed all three recordings and kept the filler words.

## Not checked in this pass
- **Listening back to the audio player.** The player shows the right length in every run, but I didn't play the audio back. Issue #3 stays open for that one check.

## Screenshots
- Windows Chrome: [prompt](real-mic/windows-chrome-1.png), [results](real-mic/windows-chrome-2.png)
- Windows Edge: [prompt](real-mic/windows-edge-1.png), [results](real-mic/windows-edge-2.png)
- iPhone Chrome: [prompt](real-mic/iphone-1.png), [length and source](real-mic/iphone-3.png), [transcript and feedback](real-mic/iphone-2.png)
