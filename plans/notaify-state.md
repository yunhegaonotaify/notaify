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
None in Phase 1. The existing Spring Boot + Postgres/pgvector service
(scaffolded on `main`, commit `dd4b18d`) is retained untouched as the future
shared backend for sync, sharing, and LLM-driven phases — not modified or
extended until a later phase needs it.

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
- **Backend** (retained, untouched in Phase 1): Java/Spring Boot,
  Postgres + pgvector, for future sync/sharing/LLM phases.
- **LLM**: deferred; pluggable `LlmClient` concept from the prior design
  carries forward conceptually for whichever future phase reintroduces it.
- **Code standard**: Java code (when touched in later phases) continues to
  define `String fn = "methodName"` and include `{fn}` in log statements,
  per the user's global Java conventions.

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

**Phase 1 — Local markdown vault manager (this pivot):** Tauri + React/TS
desktop client. Open a local folder as a vault, sidebar file/folder tree,
Notion-like block editor for `.md` files, create/rename/move/delete
files/folders, save to disk. File I/O behind an abstraction so it can later
be backed by an HTTP API instead of direct filesystem access.

Phase 2 — Team sharing / sync backend: extend the existing Spring Boot
backend so vault content can be pushed/pulled/shared across clients; client
file-I/O abstraction (Phase 1) is swapped to call this backend instead of
(or alongside) local disk.

Phase 3 — LLM impact analysis: pluggable `LlmClient` interface + cloud
implementation, analyzing markdown content changes (initially local-edit
diffs, extensible to other sources) for what changed / what might be
missing / who's impacted.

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
