# ADR-005: Hosting: GitHub Pages for the web app, Render for the API

Scope: Interview Orbit only (project-local ADR numbering).

- **Status:** Accepted. Implemented in BTHOR-15 (PR #21) and BTHOR-16 (PR #22). Live since 2026-12-06.
- **Date:** 2026-12-12 (recorded after the fact; the choice was made during Week 2, Dec 1–6)
- **Review date:** when saved sessions move to the server (needs a hosted PostgreSQL), or if the free tiers change.

## Context

By Week 2 the app had two parts that needed to be public:

1. **The web app.** Static files from `npm run build`. It needs HTTPS, because browsers only allow the microphone on
   secure origins, and it needs deep links like `/history/<id>` to load.
2. **The API.** ASP.NET Core 9 (BTHOR-3). Its only public job right now is `POST /api/transcriptions`, which forwards a
   recording to Deepgram (ADR-004). It holds the Deepgram key, so it has to run on a server, never in the browser.

Constraints: no budget, a solo developer, a public link the instructor can open at any time, and deploys that happen
on merge without manual steps.

## Options considered

| Option | Web app | API | Cost | Why not / why |
|---|---|---|---|---|
| **A. GitHub Pages + Render** | Pages, deployed by a workflow on every merge to `development` | Render free web service from the repo's `api/Dockerfile` | $0 | **Chosen.** Pages is part of the repo already; Render runs Docker for free and holds the key as a secret |
| B. Netlify (app) + Render (API) | Netlify, `public/_redirects` already existed | Render | $0 | Works, but a second account and deploy pipeline for no gain over Pages |
| C. Hugging Face Space (Docker) | Same container | Same container | Needed PRO for a Docker Space | Tried on Dec 6; blocked by the plan requirement |
| D. Azure App Service / Static Web Apps | SWA | App Service | Free tiers exist, but need a card and more setup | Too much setup for the time left in the term |
| E. Everything in one container on Render | Served by the API | Render | $0 | Web app would sleep with the API (see Consequences) and every UI change would rebuild the .NET image |

## Decision

- **Web app → GitHub Pages**, built by `.github/workflows/pages.yml` on every push to `development`. The build uses
  `VITE_BASE=/interview-orbit/` and copies `index.html` to `404.html` so deep links load.
- **API → Render free web service** (`interview-orbit-api`), built from `api/Dockerfile`. The Deepgram key is a Render
  secret (`Deepgram__ApiKey`). The web app finds the API through the repository variable `API_BASE_URL`.
- Cross-origin calls are allowed **only** from `https://bthoreau88.github.io` (CORS in `Program.cs`; test
  `Allows_the_GitHub_Pages_site_and_no_other_origin`).

## Consequences

Good:
- Zero cost. Merging to `development` updates the public site with no manual step.
- The API key never reaches the browser or the repo.

Costs and how they are handled:
- **The free Render service sleeps after 15 minutes idle** and takes about a minute to wake. The first transcription
  after a quiet period is slow. If the call fails, the API returns 502 and the app offers typing the answer instead.
- **A public API on a paid speech service can be abused.** Handled in BTHOR-17 (PR #20): 30 transcriptions per client
  per day (429 after that), recordings capped at 10 MB and 180 s (413), and an `STT_ENABLED=false` kill switch (503).
  The client address comes from `X-Forwarded-For` because Render sits in front of the app.
- **Two hosts to watch instead of one.** Accepted: they fail independently, and the web app still works without the
  API (manual transcripts, local history).
- **No database on the host yet.** BTHOR-20/21 added the EF Core model and test it on PostgreSQL in CI, but the hosted
  API doesn't connect to a database. When saved sessions move to the server, this ADR gets revisited: Render's free
  PostgreSQL expires after a time limit, so that step probably needs a paid tier or another provider.

## Evidence

- Deploy script output and first live transcription through the hosted API: Week 2 milestone, PRs #21 and #22.
- Real-device check through the hosted API (Chrome and Edge on Windows, Chrome on iPhone): `docs/evidence/real-mic-checklist.md` (PR #23).
