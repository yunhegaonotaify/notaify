# notaify — Design & Execution State

Status: **LOCKED** (approved 2026-07-22, pivot supersedes 2026-07-09 design)

## 0. Pivot Note (2026-07-22)

The original v1 (GitHub-webhook-driven LLM impact detection, dashboard-only)
is superseded by this pivot. The underlying vision — detect what changed,
what's now missing/incomplete, and who's impacted — carries forward, but:

- The primary product is now a **desktop markdown vault manager**, Notion-like
  in UI but Obsidian-like in storage model: plain `.md` files on disk,
  organized in folders, edited in place. Content can later be shared with a
  team via a backend service.
- GitHub/GitLab notification ingestion (the original Phase 1) is demoted to a
  later phase, not removed from the roadmap.
- The already-implemented GitHub webhook ingestion code
  (`feature/phase-1-github-ingestion`, commits b3753f2..7689774) was never
  merged into `main` and has been discarded (branch deleted) per explicit user
  decision — it will be reimplemented against this new plan when its phase
  comes up.
- Tech stack rebuild: only the original problem statement carries over from
  the prior design, not its stack choices for the client. The backend
  (Spring Boot + Postgres/pgvector, scaffolded on `main` at `dd4b18d`) is
  kept as-is and will serve as the future shared/sync/LLM backend.

## 0.1 Backend Replacement (2026-07-24)

The Spring Boot + Postgres/pgvector backend described in §0 was never
extended past its health-check skeleton and is now **replaced**, per explicit
user decision, with a Python FastAPI + LangChain RAG service so semantic
search/Q&A over the vault can be built directly rather than through a Java
backend. This supersedes §3.4 and the backend line of §5 below.

- `backend/` (Java/Spring Boot), `db/init.sql`, and `docker-compose.yml` are
  deleted from the repo (no longer "retained untouched" — they're gone).
- New `backend/` is a FastAPI service: chunk → embed (OpenAI
  `text-embedding-3-small`) → store (Chroma, local file-backed, scoped per
  `vault_id` metadata filter) → retrieve top-k → answer via Anthropic Claude
  (`claude-sonnet-4-6`). See `backend/README.md` for the API surface
  (`/health`, `/vaults/{vault_id}/documents` upsert/move/delete,
  `/vaults/{vault_id}/query`).
- This is delivered ahead of Phase 2/3 in §7 as infrastructure — the Tauri
  client is **not yet wired** to call it (still out of scope per §4 "any
  backend/network calls" until that wiring is explicitly scheduled). No auth/
  tenancy model yet; `vault_id` is caller-provided and trusted.
- Impact analysis (Phase 3) is expected to build on this same RAG
  infrastructure rather than a separate pipeline, once search/Q&A is
  validated against a real vault.

## 1. Problem & Goals

notaify helps individuals and teams manage knowledge stored as markdown, and
eventually detects when a change (in a doc, or in a connected source like
GitHub) makes other content stale, missing, or in need of teammate attention.

Phase 1 goal: give a single user a fast, local, Notion-like way to manage a
folder of markdown files. Later phases layer in sharing, source-of-truth
change detection (GitHub/GitLab, website links), and LLM-driven impact
analysis on top of that same content.

Non-goals for Phase 1: any backend calls, sync, sharing, or LLM analysis —
those are deferred to later phases (see §7).

## 2. Users

Individuals managing personal/team markdown knowledge bases, starting
single-player (local-only), with team sharing as a near-term follow-on once
the local core is solid.

## 3. V1 Scope (Phase 1: Local Markdown Vault Manager)

### 3.1 Storage model
Obsidian-style: the app operates on a user-chosen local folder ("vault") of
plain `.md` files organized in nested folders. Files are the source of truth
on disk — no proprietary database for content. No cloud/sync in Phase 1.

### 3.2 UI model
Notion-like editing experience: sidebar file/folder tree, block-style
markdown editor (rendered WYSIWYG-ish editing, not raw-text-only), create/
rename/move/delete files and folders, live-save to disk.

### 3.3 Client architecture
- React + TypeScript UI, rendered inside a **Tauri** shell for macOS and
  Windows desktop distribution. Same UI codebase is intended to be deployable
  as a plain web app later (once a backend exists for it to talk to), so the
  UI layer must not assume Tauri-only APIs are available everywhere — file
  I/O goes through an abstraction (Tauri fs APIs now; swappable for an HTTP
  API call in a future web/shared-backend build) so the same components work
  local-only today and backend-backed later without a rewrite.
- No native Swift/SwiftUI — one client codebase across macOS/Windows/(future)
  web, in favor of implementation speed and portability over "true native"
  feel.

### 3.4 Backend
No backend calls from the Phase 1 client itself (client remains local-only,
per §4). A backend now exists in the repo ahead of schedule — see §0.1 — but
the client is not wired to it in Phase 1.

### 3.5 Packaging
Tauri build producing a macOS `.app` (and Windows executable once validated
on macOS first). Docker Compose backend packaging (from the original design)
remains relevant for later phases but is untouched in Phase 1.

## 4. Explicitly Out of Scope for Phase 1

- Any backend/network calls, sync, or team sharing.
- LLM-driven impact analysis of any kind.
- GitHub/GitLab webhook ingestion (moved to a later phase, see §7).
- Website link tracking/indexing.
- Dashboard (web) — the client itself is the UI in this phase.
- Authentication/multi-tenancy.
- Native SwiftUI or separate per-platform codebases.

## 5. Tech Stack

- **Client**: React + TypeScript, packaged via Tauri (Rust shell) for
  macOS/Windows; same UI codebase portable to a future web deployment.
- **Storage**: local filesystem (`.md` files), no client-side DB in Phase 1.
- **Backend**: Python FastAPI + LangChain RAG service (Chroma vector store,
  OpenAI embeddings, Anthropic chat model) — see §0.1. Replaces the
  Spring Boot + Postgres/pgvector scaffold from Phase 0.
- **LLM**: Anthropic Claude via LangChain, already wired into the backend's
  `/query` endpoint (§0.1); the pluggable `LlmClient` concept from the prior
  design is superseded by this concrete integration.
- **Code standard**: Java code standards no longer apply to `backend/` since
  it is now Python. If a future phase reintroduces Java anywhere, the
  `String fn = "methodName"` / `{fn}` logging convention still applies per
  the user's global Java conventions.

## 6. Open Questions / Risks (carried forward, not blocking Phase 1)

- File-I/O abstraction in the client (§3.3) needs to be validated early —
  if Tauri's fs APIs don't map cleanly to a future HTTP-backed equivalent,
  the "swap later without rewrite" goal may need revisiting.
- Team-sharing model (how a local vault becomes shared/synced content) is
  undecided — deferred to the phase that introduces it.
- LLM impact-inference approach from the original design (pure LLM, no
  OWNERS.yaml) has not been re-validated against the new markdown-first
  scope; revisit when that phase is designed.

## 7. Execution Plan (phases)

Phase 0 — Repo scaffold (done, commit `dd4b18d` on `main`): directory
structure, LICENSE (Apache-2.0), README, `.gitignore`, Docker Compose
skeleton, Spring Boot + React project skeletons, Postgres + pgvector setup.
(Spring Boot/Postgres backend later deleted and replaced — see §0.1.)

**Phase 1 — Local markdown vault manager (this pivot):** Tauri + React/TS
desktop client. Open a local folder as a vault, sidebar file/folder tree,
Notion-like block editor for `.md` files, create/rename/move/delete
files/folders, save to disk. File I/O behind an abstraction so it can later
be backed by an HTTP API instead of direct filesystem access.

**Phase 1.5 — RAG backend infrastructure (done ahead of schedule, 2026-07-24,
see §0.1):** FastAPI + LangChain service for semantic search/Q&A over a
vault's markdown, with a Chroma vector store scoped per `vault_id`. Built
standalone, not yet wired to the Tauri client.

Phase 2 — Team sharing / sync backend: extend the Phase 1.5 FastAPI service
(or a sibling service) so vault content can be pushed/pulled/shared across
clients; client file-I/O abstraction (Phase 1) is swapped to call this
backend instead of (or alongside) local disk. Also the point where the
client is first wired to call the Phase 1.5 `/query` endpoint for search/Q&A.

Phase 3 — LLM impact analysis: builds on the Phase 1.5 RAG infrastructure
(retrieval + Claude) rather than a separate pipeline, analyzing markdown
content changes (initially local-edit diffs, extensible to other sources)
for what changed / what might be missing / who's impacted.

Phase 4 — GitHub/GitLab notification ingestion (formerly Phase 1 of the
original design): webhook endpoint(s), push-event parsing, diff extraction,
feeding into the Phase 3 impact-analysis pipeline as an additional change
source alongside local markdown edits.

Phase 5 — Website link indexing: `links.yaml` loader, conditional-fetch +
content-hash incremental re-indexing job, embedding storage in pgvector.

Phase 6 — Cross-check pipeline: change-triggered diff embedding → vector
similarity shortlist → LLM relevance confirmation against website links.

Phase 7 — Dashboard / multi-client surfacing: web deployment of the client
(§3.3), and/or a dedicated dashboard view of flagged impact items across a
team's shared vault.

Phase 8 — Packaging & docs: Tauri build/signing for macOS & Windows, Docker
Compose wiring for the backend, setup docs, contribution guide.

Each phase will be dispatched to `implementation-engineer` (and
`test-engineer`/`code-reviewer` as appropriate) and reviewed against this
locked design before advancing to the next phase. Any design change requires
explicit user approval and an update to this document.
