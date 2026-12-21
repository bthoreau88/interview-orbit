# Interview Orbit: Architecture (as built)

Version: V002, 2026-12-12. Describes the `development` branch after the Week 3 sprint (BTHOR-14/20/21/55).
V001 (2026-10-16) described the client-only prototype; what changed since then is in
[Changes since V001](#changes-since-v001). Every box and arrow below maps to a file listed in the tables. Where the
V002 planning PDF proposed something different, the difference is stated in [Plan vs. built](#plan-vs-built).

Live: web app <https://bthoreau88.github.io/interview-orbit/> · API <https://interview-orbit-api.onrender.com/health>

Related: [ADR-001](adr/ADR-001-client-modules-and-persistence-port.md) ·
[ADR-002](adr/ADR-002-transcript-provenance.md) · [ADR-003](adr/ADR-003-accessible-liquid-material.md) ·
[ADR-004](adr/ADR-004-speech-to-text-provider.md) · [ADR-005](adr/ADR-005-hosting-github-pages-and-render.md) ·
[Data contract](DATA_CONTRACT.md) · rendered diagrams in [`diagrams/`](diagrams/) (V002, redrawn 2026-12-21 with `scripts/render-diagrams.mjs`).

## 1. System context

One person practises interview answers in a browser, or in the installed app on a phone. There is no account.
Sessions are still saved only on the device (IndexedDB). The one server call is **live transcription**: when the
candidate chooses it, the recording goes to the Interview Orbit API, which forwards it to Deepgram and returns the
transcript with filler words kept (ADR-004). Audio is never stored anywhere.

```mermaid
flowchart LR
  user([Candidate<br/>practises answers])
  subgraph browser[Browser or installed app on the candidate's device]
    app[Interview Orbit<br/>single-page app<br/>React 19 + TypeScript]
    sw[Service worker<br/>offline app shell]
    mic[(Microphone +<br/>MediaRecorder API)]
    idb[(IndexedDB<br/>database: interview-orbit)]
  end
  pages[GitHub Pages<br/>static files]
  api[Interview Orbit API<br/>ASP.NET Core 9 on Render]
  dg[Deepgram<br/>speech-to-text, nova-2]
  user -- "uses" --> app
  app -- "audio capture after consent<br/>(memory only)" --> mic
  app -- "save / list / get / remove<br/>session records (no audio)" --> idb
  pages -- "delivers build output<br/>(cached by the service worker)" --> app
  app -- "POST /api/transcriptions<br/>only when 'Live' is chosen" --> api
  api -- "audio in, transcript out<br/>(key held on the server)" --> dg
```

## 2. Containers

| Container | Technology | Responsibility | Built? |
|---|---|---|---|
| Single-page app | React 19, TypeScript 5.9, Vite 8, react-router 7 | All UI, domain logic, recording | Yes |
| Service worker + manifest | Generated `sw.js` (`build-tools/serviceWorkerPlugin.ts`), `public/manifest.webmanifest` | Installable app; opens offline after one visit | Yes, BTHOR-14 (#27) |
| Browser storage | IndexedDB (`interview-orbit` v1, store `sessions`) | Durable session records on one device | Yes |
| Static host | GitHub Pages, `.github/workflows/pages.yml` | Serves the build; redeploys on every merge to `development` | Yes, BTHOR-15 (#21), ADR-005 |
| API | ASP.NET Core 9 (`api/InterviewOrbit.Api`), Docker on Render | `/health`, `POST /api/transcriptions` (Deepgram), rate limit | Yes, BTHOR-3/5/16/17 (#7, #10, #22, #20) |
| Database layer | EF Core 9: SQLite (local, tests) and PostgreSQL (hosting) | Users, Prompts, PracticeSessions, DeliveryAnalyses | Model, migrations and tests only, BTHOR-20/21 (#25, #26). **Not connected in hosting yet** |

```mermaid
flowchart LR
  subgraph spa[Single-page app container]
    direction LR
    ui[UI layer<br/>routes/, components/]
    st[Application state<br/>state/DraftSession<br/>state/SessionRepository]
    rec[Recorder adapter<br/>recorder/useRecorder + recorderState<br/>uses browser getUserMedia + MediaRecorder]
    per[Persistence adapters<br/>IndexedDbSessionRepository uses browser IndexedDB<br/>InMemorySessionRepository for tests]
    api[[Future HTTP adapter<br/>NOT BUILT]]
    dom[Domain core<br/>domain/: prompts, analyzer,<br/>sessionFactory,<br/>SessionRepository port<br/>no browser or framework imports]
  end
  ui --> st
  ui --> rec
  ui --> dom
  st --> dom
  st -. injects .-> per
  rec --> dom
  per -- implements port --> dom
  api -. would implement port .-> dom
```

Dependency rule (ADR-001): arrows point **into** `domain/`. The domain has no imports from React, the router,
storage, or browser media APIs. This is enforced by `src/architecture.test.ts`, which fails the build if:

- `domain/` imports React, the router, or any other layer;
- `persistence/` imports anything other than `domain/`;
- a route or component imports a storage adapter directly;
- any file outside `recorder/` calls `getUserMedia` or `new MediaRecorder`;
- any source file other than `transcription/liveTranscriber.ts` performs network I/O (`fetch`, XHR, WebSocket,
  `sendBeacon`). This rule moved the service-worker generator out of `src/` into `build-tools/` during BTHOR-14.

## 3. Components (single-page app)

| Component | File | Notes |
|---|---|---|
| Routes | `src/main.tsx:33-39` | `/`, `/practice`, `/record/:promptId`, `/results`, `/history`, `/history/:sessionId`, `*` |
| Prompt catalog | `src/domain/prompts.ts` | 12 curated prompts, 6 categories (Technical added in BTHOR-9, #14); static |
| Rubrics + guidelines | `src/domain/rubrics.ts` | Versioned rubrics `star/1`, `technical/1`, `communication/1` (BTHOR-10, #17); per-category pace and filler guidelines (BTHOR-12, #18) |
| Self-review | `src/domain/selfReview.ts`, `components/SelfReviewChecklist.tsx` | The candidate marks each rubric criterion Present / Partial / Missing after results; saved with the session (BTHOR-11, #19) |
| Live transcription adapter | `src/transcription/liveTranscriber.ts` | Only network code in `src/`. Maps 413 / 429 / 503 / 502 / offline to `TranscriptionFailure` so the UI can offer typing instead (BTHOR-5/6, #10, #12) |
| Analyzer | `src/domain/analyzer.ts:98` | Pure function, version `io-analyzer/1` (`:11`) |
| Session factory + validation | `src/domain/sessionFactory.ts:11,38,55` | Builds records without audio; validates records read back |
| Persistence port | `src/domain/sessionRepository.ts:8` | `save`, `list`, `get`, `remove`; typed `StorageError` (`:22`) |
| IndexedDB adapter | `src/persistence/indexedDbSessionRepository.ts:13` | Commit-then-read-back save (`:86-96`) |
| In-memory adapter | `src/persistence/inMemorySessionRepository.ts:6` | Tests; simulated failures |
| Recorder state machine | `src/recorder/recorderState.ts:23` | Pure reducer: unsupported / idle / requesting / recording / stopped / error |
| Recorder adapter | `src/recorder/useRecorder.ts:20` | Only place that opens the microphone (`:45`) |
| Draft session | `src/state/DraftSession.tsx:26` | In-memory attempt; owns the audio Blob URL lifecycle |
| Repository provider | `src/state/SessionRepository.tsx:7` | Injects the adapter (IndexedDB by default) |

## 4. Runtime: record, review, save

```mermaid
sequenceDiagram
  autonumber
  actor U as Candidate
  participant R as Recorder screen<br/>routes/Recorder.tsx
  participant H as useRecorder<br/>recorder/useRecorder.ts
  participant B as Browser media<br/>getUserMedia + MediaRecorder
  participant D as DraftSession<br/>state/DraftSession.tsx
  participant S as Results screen<br/>routes/Results.tsx
  participant A as analyze()<br/>domain/analyzer.ts
  participant F as createSession()<br/>domain/sessionFactory.ts
  participant P as IndexedDbSessionRepository
  participant I as IndexedDB

  U->>R: open /record/:promptId (consent notice shown, mic off)
  U->>R: press "Start recording"
  R->>H: start()
  H->>B: getUserMedia({audio:true})
  alt permission denied / no device
    B-->>H: NotAllowedError / NotFoundError
    H-->>R: state = error (denied | no-device)
    R-->>U: recovery steps, "Try again", "Continue without recording"
    U->>R: "Continue without recording"
    R->>D: begin(promptId, null)  [no recording, no duration]
  else granted
    B-->>H: MediaStream
    H->>B: new MediaRecorder(stream).start(1000)
    U->>R: press "Stop recording" (or 180 s cap inside the hook)
    R->>H: stop()
    H->>B: recorder.stop(), then stop all tracks (mic off)
    B-->>H: Blob chunks (memory only)
    H-->>R: state = stopped {durationSeconds, objectUrl}
    U->>R: "Use this answer"
    R->>H: handOff()  [hook stops owning the Blob URL]
    R->>D: begin(promptId, recording)  [draft now owns and later revokes it]
  end
  R->>S: navigate /results
  U->>S: choose transcript source (live / manual / demo / none)
  opt live
    S->>S: transcribeRecording() -> POST /api/transcriptions (see §4a)
    S-->>U: review the transcript before it is analysed (BTHOR-6)
  end
  S->>A: analyze({text, source, durationSeconds})
  A-->>S: Analysis (complete | not-scorable)
  U->>S: press "Save session"
  S->>F: createSession(draft, analysis, uuid, now)  [no audio fields]
  S->>P: save(session)
  P->>I: put(session) in readwrite transaction
  I-->>P: transaction complete
  P->>I: get(id)  [read back]
  alt record readable
    I-->>P: record
    P-->>S: stored session
    S->>D: markSaved(id)  [attempt becomes read-only]
    S-->>U: "Saved" + "Open in History"
  else error / quota / unavailable
    P-->>S: StorageError(kind)
    S-->>U: "Not saved" + reason + "Try saving again"
  end
```

## 4a. Runtime: live transcription (API)

```mermaid
sequenceDiagram
  autonumber
  participant C as liveTranscriber.ts<br/>(browser)
  participant RL as Rate limiter<br/>30 per client per day
  participant E as TranscriptionEndpoints.cs
  participant D as DeepgramTranscriptionProvider
  participant DG as Deepgram nova-2

  C->>RL: POST /api/transcriptions (multipart audio)
  alt 31st request today from this client
    RL-->>C: 429 -> "limit" (offer typing)
  else allowed
    RL->>E: request
    alt STT_ENABLED=false
      E-->>C: 503 -> "off"
    else over 10 MB or 180 s
      E-->>C: 413 -> "too-large"
    else
      E->>D: stream audio (memory only, never written to disk)
      D->>DG: filler_words=true, model=nova-2
      DG-->>D: transcript or error
      D-->>E: text
      E-->>C: 200 { text, words, source: "live" }  /  502 on provider failure -> "unavailable"
    end
  end
```

Tests: `api/InterviewOrbit.Api.Tests/TranscriptionEndpointTests.cs` covers each branch above, including
`The_31st_request_from_one_client_in_a_day_gets_429` and `No_audio_is_written_to_disk_while_it_is_being_transcribed`.

## 5. Runtime: History, open, delete

```mermaid
sequenceDiagram
  autonumber
  actor U as Candidate
  participant L as History screen<br/>routes/History.tsx
  participant V as Detail screen<br/>routes/SessionDetail.tsx
  participant P as IndexedDbSessionRepository
  participant I as IndexedDB

  U->>L: open /history (also after refresh)
  L->>P: list()
  P->>I: getAll()
  I-->>P: raw records
  P-->>L: valid sessions newest first + skippedInvalid count
  L-->>U: list, or empty / error / "N unreadable records" state
  U->>V: "Open" -> /history/:id
  V->>P: get(id)
  P-->>V: session | null | StorageError
  V-->>U: detail (prompt, source badge, transcript, metrics) or not-found
  U->>V: "Delete session"
  V-->>U: confirm dialog (focus on Cancel)
  alt Cancel
    U->>V: Cancel (record untouched)
  else Yes, delete
    V->>P: remove(id)
    P->>I: get(id) then delete(id) in one readwrite transaction
    I-->>P: transaction complete
    P-->>V: resolved (or not-found / write-failed)
    V-->>U: navigate /history with "Session deleted"
  end
```

## 6. Deployment view

See ADR-005 for why these hosts were chosen.

| Piece | Where | How it gets there | Config |
|---|---|---|---|
| Web app | GitHub Pages, `/interview-orbit/` | `pages.yml` on every push to `development` | `VITE_BASE=/interview-orbit/`, `VITE_API_BASE` from repo variable `API_BASE_URL`; `404.html` copy for deep links |
| Service worker | Same origin, `/interview-orbit/sw.js` | Written into `dist/` at build time with the exact hashed file names | Precaches ~14 files (~550 KB); never caches `/api` |
| API | Render free web service `interview-orbit-api` | Docker build from `api/Dockerfile` | `Deepgram__ApiKey` (secret), `STT_ENABLED`, CORS allows only `https://bthoreau88.github.io`; sleeps after 15 min idle |
| Database | Not hosted yet | — | `Database:Provider` + `ConnectionStrings:Default` unset, so the API runs without one |

CI (`.github/workflows/ci.yml`) runs on every PR, and branch protection on `development` requires all of it:
frontend typecheck + unit tests, the API tests on SQLite and on PostgreSQL 17 (BTHOR-21, #26), and the Playwright
e2e suite on desktop and mobile-360 (BTHOR-55, #24). PR #28 shows a deliberately failing e2e test blocking a merge.

`public/_redirects` is left over from the earlier Netlify plan and is harmless on Pages.

## 7. Quality scenarios (PDF p. 7) mapped to code and tests

| Scenario | Mechanism | Evidence |
|---|---|---|
| Reliability: no fake "Saved" | Save resolves after commit + read-back; errors surface | `indexedDbSessionRepository.ts:86-96`; e2e `AT-13` |
| Reliability: regressions can't merge | Every PR runs unit, API (SQLite + PostgreSQL) and e2e; all required | `ci.yml`; branch protection; proof PR #28 |
| Security: no client secrets; bounded input | Speech key only on the server; one network module in `src/`; transcript capped at 20,000 chars; audio 10 MB / 180 s | `architecture.test.ts`; `sessionFactory.ts:5`; `TranscriptionEndpointTests` (413) |
| Cost / abuse: public API on a paid service | 30 transcriptions per client per day; kill switch | `TranscriptionEndpoints.cs`; tests for 429 and 503 (BTHOR-17, #20) |
| Availability: works offline and when the API is down | Service worker app shell; typing fallback on any transcription failure | e2e `pwa.spec.ts`; 502 test |
| Privacy: consent, retention, delete | Mic opens only in `start()`; audio memory-only; delete removes record | `useRecorder.ts:45`; e2e `AT-02/03/18`, `AT-09..12` |
| Maintainability: provider isolation | Persistence port + adapters; transcript source enum | ADR-001, ADR-002; contract tests |
| Portability: Chrome/Edge, mobile width | Feature detection + unsupported path; 360px tests | `useRecorder.ts:7`; e2e mobile-360 project |

## Plan vs. built

| V002 PDF proposal | Built | Why | Record |
|---|---|---|---|
| React/TypeScript client | React 19 + TypeScript | As proposed | — |
| ASP.NET Core Web API | Built for transcription only (Nov–Dec): `/health`, `POST /api/transcriptions` | Speech-to-text needs a server to hold the key | ADR-004, ADR-005 |
| SQLite / EF Core | EF Core model + migrations for SQLite **and** PostgreSQL, tested in CI; sessions still saved in IndexedDB | Server-side saving is the next step; the model is ready, the endpoints aren't | BTHOR-20/21 |
| `GET /api/prompts` etc. | Same operations as an in-process port | HTTP contract kept as a specification for a future adapter | [Data contract §4](DATA_CONTRACT.md#4-proposed-http-api-not-implemented) |
| Speech-to-text adapter | Live source enabled through the API, Deepgram nova-2 with filler words | Chosen from a measured spike (73 hand-counted fillers) | ADR-002, ADR-004 |
| (not in plan) | Installable PWA with offline app shell | People practise on phones | BTHOR-14 |
| Liquid glass UI | Token-driven material with opacity floor | Accessibility first | ADR-003 |

## Changes since V001

| Date | Change | Ticket / PR |
|---|---|---|
| 2026-11-20 | API project, `/health`, CI on every PR | BTHOR-3 (#7), BTHOR-4 (#8) |
| 2026-11-20 | `POST /api/transcriptions`; transcript review screen | BTHOR-5 (#10), BTHOR-6 (#12) |
| 2026-11-29 | Provider decision: Deepgram nova-2 | BTHOR-2 (#13), ADR-004 |
| 2026-11-29 | Rubrics, guidelines, Technical category, MEASURED / GUIDELINE labels | BTHOR-9/10/12/13 (#14, #16–#18) |
| 2026-12-04 | Self-review checklist; rate limit + kill switch; Pages deploy; API on Render | BTHOR-11/17/15/16 (#19–#22), ADR-005 |
| 2026-12-07 | Real-microphone test on Windows Chrome/Edge and iPhone Chrome | BTHOR-19 (#23) |
| 2026-12-12 | e2e in CI and required; EF Core model; PostgreSQL CI; installable PWA | BTHOR-55 (#24), BTHOR-20 (#25), BTHOR-21 (#26), BTHOR-14 (#27) |
