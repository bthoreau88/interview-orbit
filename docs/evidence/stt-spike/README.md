# Speech-to-text spike (BTHOR-2): evidence for ADR-004

- `Hand_Count_Sheet.csv`: my own count of "um" and "uh" in five practice answers. I listened to each answer in full. This is the ground truth.
- `compare_stt.mjs`: sends each recording to Deepgram nova-3, Deepgram nova-2 and AssemblyAI with filler words enabled, counts um/uh with one shared rule, and writes `results.md` and `results.json`.
- `results.md`: the run from 2026-11-29 that ADR-004 is based on.

The recordings and transcripts aren't committed, because they're my personal practice answers. To re-run, put `answer1..5` audio in `audio/`, then put `DEEPGRAM_API_KEY` and `ASSEMBLYAI_API_KEY` in a local `.env`, which is ignored by git. Then run `node compare_stt.mjs`.
