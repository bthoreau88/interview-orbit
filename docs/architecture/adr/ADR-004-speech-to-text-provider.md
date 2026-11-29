# ADR-004: Speech-to-text provider for filler-word feedback: Deepgram nova-2

Scope: Interview Orbit only (project-local ADR numbering).

- **Status:** Accepted. Implemented in `DeepgramTranscriptionProvider` (BTHOR-2).
- **Date:** 2026-11-29
- **Review date:** when the sample grows past one speaker, or if Deepgram retires nova-2.

## Context

Filler words ("um", "uh") are one of the main things the app measures. A typed transcript can't measure them, because
nobody types "um". So BTHOR-5 sends the recording to a speech-to-text service with filler words turned on. Sprint 1
shipped Deepgram's newest model, nova-3, with `filler_words=true`, but nobody had checked how many fillers it actually keeps.

The completion criterion for BTHOR-2 was: real numbers from hand-counted recordings, and a chosen provider with the reason.

## Method

- Five practice answers recorded by me (47–87 s each, 309 s total), on the same mic and in the same room.
- **Hand count:** I listened to every answer in full and tapped each "um" and "uh" with a counter page. The total was **73**
  (49 um, 24 uh). This is the ground truth; no service grades itself.
- Each recording was sent to three configurations with filler words enabled:
  - Deepgram nova-3 (`filler_words=true`);
  - Deepgram nova-2 (`filler_words=true`);
  - AssemblyAI (`disfluencies=true`).
- Each returned transcript was counted with the same rule (the um/uh family only).
- **Recall** for a recording is `min(found, hand) / hand`, averaged across the five. Latency is wall-clock time from
  request to finished transcript.
- Script, hand counts and full results: `docs/evidence/stt-spike/`. Run 2026-11-29.

## Results

| Recording | Hand count | Deepgram nova-3 | Deepgram nova-2 | AssemblyAI |
|---|---|---|---|---|
| answer1 | 15 | 3 | 9 | 10 |
| answer2 | 16 | 6 | 15 | 14 |
| answer3 | 21 | 13 | 22 | 20 |
| answer4 | 11 | 2 | 9 | 10 |
| answer5 | 10 | 1 | 6 | 8 |
| **Total** | **73** | **25** | **61** | **62** |
| Average recall | | 30% | 79% | 84% |
| Average latency | | 3.3 s | 2.5 s | 8.3 s |

## Decision

**Use Deepgram with the nova-2 model and `filler_words=true`.** The endpoint is pinned in
`DeepgramTranscriptionProvider.Endpoint`. `DeepgramProviderTests` fails if the model or the filler flag changes.

The reasons:
1. **nova-3 is not usable for this feature.** It kept only 25 of 73 fillers. Four of my five answers would have
   shown fewer than half of my real fillers, which would make the app's main number wrong.
2. **nova-2 and AssemblyAI found almost the same total** (61 against 62). The 5-point recall gap is about one filler
   per recording. AssemblyAI's count also moved by one between two runs of the same audio (13, then 14 on answer2),
   so the gap is within run-to-run noise on a sample this size.
3. **nova-2 is about 3 times faster** (2.5 s against 8.3 s). It answers synchronously, so it fits the existing
   endpoint with no upload-and-poll loop.
4. Staying on Deepgram means the change is one line plus a test, not a new adapter.

## Consequences and trade-offs

- The app still under-counts: about 1 in 5 fillers is missed. The transcript review screen (BTHOR-6) already lets me
  correct the text before analysis, and the filler number should keep saying it comes from the transcript.
- nova-2 can over-count. answer3 got 22 against my 21. Recall is capped so that this doesn't inflate the score, but
  the next spike should also report precision (whether each found filler is at the right place).
- **Small sample:** one speaker and five answers. Before anyone else uses the app, the hand-count set needs more
  speakers and accents.
- **Pinning an older model is a dependency risk.** If Deepgram deprecates nova-2, AssemblyAI is the measured fallback
  (84% recall, slower). Re-run `compare_stt.mjs` before any switch.
- Lesson: "newest model" was assumed to be "best for this feature". It was the worst. Feature-specific checks against
  hand-labelled data come before choosing a provider.
