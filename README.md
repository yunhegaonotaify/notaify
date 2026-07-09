# notaify

notaify is an LLM-powered impact-detection and notification platform. When a
source of truth changes — a GitHub commit/README update, or a page in a
tracked list of external websites — notaify uses an LLM to work out:

1. What key information changed.
2. What might now be missing or incomplete as a result.
3. Which teammates are likely impacted, based on what they're currently
   working on.

Flagged impact items are surfaced on a dashboard.

See [`ROADMAP.md`](ROADMAP.md) for the shareable, version-oriented plan and
[`plans/notaify-state.md`](plans/notaify-state.md) for the full locked
architecture design and phase-by-phase execution tracking.

## Architecture

- **Backend**: Java 21 / Spring Boot — GitHub webhook endpoint, scheduled
  website-link indexing job, REST API for the dashboard.
- **Frontend**: React + TypeScript (Vite) — dashboard UI.
- **Database**: Postgres + pgvector — app data and embeddings in one store,
  behind a repository interface that allows swapping to a dedicated vector
  DB later without touching ingestion/query call sites.
- **LLM**: pluggable client interface; v1 ships a cloud LLM implementation
  (self-hosted/local model support is a deferred, interface-compatible
  future addition).

## Running locally

```sh
docker compose up --build
```

This starts three services:

| Service    | Port  | Description                          |
|------------|-------|---------------------------------------|
| `postgres` | 5432  | Postgres with the `pgvector` extension |
| `backend`  | 8080  | Spring Boot API (`GET /api/health` to verify it's up) |
| `frontend` | 5173  | React dashboard                        |

## Repository layout

```
backend/    Spring Boot application (Java 21, Maven)
frontend/   React + TypeScript dashboard (Vite)
db/         Database init scripts (pgvector extension setup)
plans/      Locked architecture design and execution state
```

## License

Apache License 2.0 — see [`LICENSE`](LICENSE).
