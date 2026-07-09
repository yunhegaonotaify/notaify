# notaify — Design & Execution State

Status: **LOCKED** (approved 2026-07-09)

## 1. Problem & Goals

notaify is an LLM-powered impact-detection and notification platform. When a
source of truth changes, the system determines:

1. What key information changed.
2. What might now be missing or incomplete as a result.
3. Which teammates are likely impacted, based on what they're currently
   working on.

Results are surfaced on a dashboard. Non-goal for v1: pushing notifications
to chat tools, email, or a mobile app — those are future channels layered on
top of the same detection pipeline.

## 2. Users

Teams of any size, starting with small-to-mid teams. Enterprise adoption is a
future goal but not a v1 requirement (no multi-tenant auth, no on-prem LLM
requirement yet — see Non-Goals).

## 3. V1 Scope

### 3.1 Sources of change
- **GitHub**: commits and README/doc content changes in a repo, delivered via
  **GitHub webhook** (push events) to a public notaify endpoint. Real-time,
  no polling/rate-limit concerns.
- **Website link list**: a repo-tracked config file (`links.yaml`, PR-edited)
  listing external URLs (starting at ~100, designed to scale further). Two
  triggers: (a) scheduled polling for drift, and (b) an immediate check
  fired by each GitHub push.

### 3.2 Impact heuristic (GitHub)
Pure LLM inference: the diff plus surrounding README/doc content is passed to
the LLM, which infers likely-impacted people/teams directly from repo
content (commit authors, mentions, ownership described in docs). No
`OWNERS.yaml`, no git-blame-based heuristic in v1 — kept simple, revisit if
inference quality is insufficient in practice.

### 3.3 Website link checking — incremental re-indexing
To avoid the "re-embed everything every cycle" bottleneck, indexing is
incremental:

- Each tracked link stores: `url`, `etag`, `last_modified`, `content_hash`,
  `embedding(s)`, `last_checked_at`, `last_changed_at`.
- On each check (scheduled tick, or the immediate git-triggered check), the
  job first does a cheap conditional fetch: HTTP conditional `GET`/`HEAD`
  using `ETag`/`Last-Modified` if the server supports it, otherwise a `GET`
  followed by content-hash comparison against the stored hash.
- Only pages whose `ETag`/`Last-Modified`/hash differ from the last-indexed
  version are re-fetched in full, re-chunked, and re-embedded. Unchanged
  pages are skipped — the job stays cheap regardless of link-list size.
- On a GitHub push: the diff is embedded, then compared via vector
  similarity search against already-current link embeddings (never triggers
  a full re-crawl inline) to shortlist candidates. The LLM then reviews only
  the shortlisted candidates to confirm/explain relevance. This two-stage
  approach (embeddings for recall, LLM for precision) keeps LLM cost bounded
  independent of link-list size.

### 3.4 LLM integration
Pluggable `LlmClient`-style interface. V1 ships a cloud implementation
(Claude or OpenAI). Self-hosted/local model support is deferred, but the
interface must not assume a cloud-only shape (e.g. no hardcoded API-only
concerns leaking into calling code) so a local implementation can be added
later without touching call sites.

### 3.5 Dashboard
React + TypeScript SPA calling the Spring Boot REST API. Lists flagged
impact items: what changed, what might be missing, who's likely impacted,
related website links. No push notifications in v1. No auth in v1
(single-tenant / local-use assumption).

### 3.6 Data storage
Postgres + pgvector as the single datastore for both app data (tracked
repos, link list state, flagged items) and embeddings. Vector search sits
behind a repository interface so it can be swapped to a dedicated vector DB
(e.g. Qdrant) later, purely as an infra swap — ingestion/query call sites
don't change.

### 3.7 Packaging
Docker Compose: backend + Postgres + frontend as containers, single command
to self-host. Fits the open-source distribution goal.

### 3.8 Licensing
Apache-2.0 at scaffold time. Business model (open-core / dual-license / etc.)
is explicitly deferred — do not introduce module boundaries or code
separation motivated by a future licensing split until that decision is
made.

## 4. Explicitly Out of Scope for V1

- Jira/Linear/other non-GitHub, non-website sources.
- Self-hosted/local LLM implementation (interface allows it later).
- Slack/Teams/email push notifications.
- Mobile app.
- Per-user notification preferences/fine-tuning.
- Dashboard authentication/multi-tenancy.
- Dedicated vector DB (pgvector is sufficient at v1 scale).

## 5. Tech Stack

- **Backend**: Java, Spring Boot (REST API, webhook endpoint, scheduled
  jobs for link polling).
- **Frontend**: React + TypeScript.
- **Database**: Postgres + pgvector.
- **LLM**: Cloud API via pluggable client interface.
- **Packaging**: Docker Compose.
- **Code standard**: each method defines `String fn = "methodName"` and log
  statements include `{fn}`, per user's global Java conventions.

## 6. Open Questions / Risks (carried forward, not blocking v1)

- LLM-only impact inference (3.2) may under-perform without any ownership
  ground truth — revisit if false-negative rate is high in practice.
- No auth in v1 means this is not yet safe for multi-team/public exposure;
  must be addressed before any enterprise-facing deployment.
- Licensing/business model decision deferred — revisit after v1 usage
  signal, per user's explicit choice.

## 7. Execution Plan (phases)

Phase 0 — Repo scaffold: directory structure, LICENSE (Apache-2.0),
README, `.gitignore`, Docker Compose skeleton, Spring Boot + React project
skeletons, Postgres + pgvector setup.

Phase 1 — GitHub ingestion: webhook endpoint, push-event parsing, diff
extraction, persistence of raw events.

Phase 2 — LLM impact analysis: pluggable `LlmClient` interface + cloud
implementation, diff/doc-content → impact analysis pipeline.

Phase 3 — Website link indexing: `links.yaml` loader, conditional-fetch +
content-hash incremental re-indexing job, embedding storage in pgvector.

Phase 4 — Cross-check pipeline: git-triggered diff embedding → vector
similarity shortlist → LLM relevance confirmation against website links.

Phase 5 — Dashboard: REST API for flagged items, React UI to display them.

Phase 6 — Packaging & docs: Docker Compose wiring, setup docs, contribution
guide.

Each phase will be dispatched to `implementation-engineer` (and
`test-engineer`/`code-reviewer` as appropriate) and reviewed against this
locked design before advancing to the next phase. Any design change requires
explicit user approval and an update to this document.
