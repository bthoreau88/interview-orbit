# Interview Orbit API

ASP.NET Core 9 Web API for Interview Orbit (BTHOR-3). The SDK version is pinned in `global.json`.

## Run
```
dotnet run --project InterviewOrbit.Api
```
Then open `http://localhost:<port>/health` (the port is printed on startup). It returns `{"status":"ok"}`.

## Test
```
dotnet test
```
By default the database tests use SQLite in memory, so nothing needs to be installed.

### Run the tests against PostgreSQL
CI runs the whole suite a second time on PostgreSQL 17, because hosting will use PostgreSQL. To do the same locally, start a server (for example `docker run -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:17`) and run:
```
# bash
TEST_DB=postgres TEST_POSTGRES="Host=localhost;Port=5432;Username=postgres;Password=postgres" dotnet test

# PowerShell
$env:TEST_DB="postgres"; $env:TEST_POSTGRES="Host=localhost;Port=5432;Username=postgres;Password=postgres"; dotnet test
```
Each test creates its own throwaway database (`io_test_<guid>`), applies the migrations, and drops it afterward, so the user needs permission to create databases.

## Database
The model is in `InterviewOrbit.Api/Data`: Users, Prompts, PracticeSessions and DeliveryAnalyses. SQLite and PostgreSQL each have their own migrations (`Data/Migrations/Sqlite`, `Data/Migrations/Postgres`), because column types differ between them. After changing the model, add a migration for both:
```
cd InterviewOrbit.Api
dotnet tool restore
dotnet tool run dotnet-ef migrations add <Name> --context SqliteDbContext --output-dir Data/Migrations/Sqlite
dotnet tool run dotnet-ef migrations add <Name> --context PostgresDbContext --output-dir Data/Migrations/Postgres
```
The API only connects to a database when `Database:Provider` (`sqlite` or `postgres`) and `ConnectionStrings:Default` are both set. The hosted API doesn't set them yet.

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness check, returns 200 `{"status":"ok"}` |
| POST | `/api/transcriptions` | multipart `audio` file + `durationSeconds`; returns `{ text, words[], source: "live" }` with filler words kept. 413 over 10 MB or 180 s, 400 without audio, 502 if the provider is unavailable (the app then falls back to manual entry) |

## Speech-to-text key (local)
The key is never committed. Store it with user-secrets:
```
dotnet user-secrets init --project InterviewOrbit.Api
dotnet user-secrets set "Deepgram:ApiKey" "<your key>" --project InterviewOrbit.Api
```
When hosted, set the environment variable `Deepgram__ApiKey` instead.

Audio is held in memory only (uploads up to the 10 MB limit are never buffered to a temp file), sent to the provider, and cleared when the request ends. A test checks for temp files while transcription is in progress.
