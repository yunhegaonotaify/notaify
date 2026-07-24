# notaify Roadmap

This page tracks planned versions for notaify so the team (and the open-source
community) can see what's shipped, what's next, and what's deferred. Detailed
architecture and phase execution tracking lives in
[`plans/notaify-state.md`](plans/notaify-state.md) — this page is the
shareable, version-oriented summary of that plan.

Status legend: ✅ Done · 🚧 In Progress · 📋 Planned

> **2026-07-22 pivot:** notaify's primary product is now a local, Notion-like
> markdown vault manager (plain `.md` files on disk, Tauri + React/TS
> client), with team sharing, LLM impact analysis, and GitHub/GitLab
> ingestion following as later releases on the same backend. See
> `plans/notaify-state.md` §0 for the full pivot rationale.

## v0.1.0 — Foundations
Status: ✅ Done

- Repo scaffold: LICENSE (Apache-2.0), README, `.gitignore`
- Docker Compose skeleton (backend + Postgres + frontend)
- Spring Boot project skeleton
- React + TypeScript project skeleton
- Postgres + pgvector setup

  (Superseded — see v0.2.5: the Spring Boot/Postgres backend was deleted and
  replaced with a Python FastAPI + LangChain RAG service.)

## v0.2.0 — Local Markdown Vault Manager
Status: ✅ Done

- Tauri + React/TypeScript desktop client (macOS, then Windows)
- Open a local folder as a vault; sidebar file/folder tree
- Notion-like block editor for `.md` files
- Create/rename/move/delete files and folders; live-save to disk
- File I/O behind a client-side abstraction (local filesystem now, swappable
  for a backend API call in a later release)

**v0.2.0 is the first usable release: a local, single-user markdown editor.**

## v0.2.5 — RAG Backend (search/Q&A infrastructure)
Status: ✅ Done

- Python FastAPI + LangChain service replacing the Spring Boot/Postgres
  backend scaffold
- Markdown chunking, OpenAI embeddings, local Chroma vector store scoped per
  vault (`vault_id` metadata filter)
- `/vaults/{vault_id}/documents` upsert/move/delete, `/vaults/{vault_id}/query`
  (retrieval + Anthropic Claude answer generation)
- Not yet wired to the Tauri client — see `plans/notaify-state.md` §0.1

## v0.3.0 — Team Sharing / Sync Backend
Status: 📋 Planned

- Extend the v0.2.5 FastAPI service so vault content can be pushed/pulled/
  shared across clients
- Wire the Tauri client to call the v0.2.5 `/query` endpoint for search/Q&A
- Client file-I/O abstraction (v0.2.0) swapped to call this backend

## v0.4.0 — LLM Impact Analysis
Status: 📋 Planned

- Pluggable `LlmClient` interface with cloud implementation
- Analyze markdown content changes: what changed, what's missing, who's
  impacted

## v0.5.0 — GitHub/GitLab Notification Ingestion
Status: 📋 Planned

- Webhook endpoint(s) for GitHub/GitLab push events
- Diff extraction and raw event persistence
- Feeds into the v0.4.0 impact-analysis pipeline as an additional change
  source alongside local markdown edits

## v0.6.0 — Website Link Indexing & Cross-Check
Status: 📋 Planned

- `links.yaml` loader for the tracked website link list
- Incremental re-indexing (ETag / Last-Modified / content-hash — only
  re-embed changed pages, not full re-crawls)
- Embedding storage in pgvector
- Change-triggered cross-check: diff embedding → vector similarity shortlist
  → LLM relevance confirmation

## v1.0.0 — Dashboard, Web Client & Self-Hosting
Status: 📋 Planned

- Web deployment of the client (same React/TS codebase as the desktop app)
- Dashboard view of flagged impact items across a team's shared vault
- Tauri build/signing for macOS & Windows; Docker Compose packaging for the
  backend
- Setup docs and contribution guide

**v1.0.0 is the first complete, self-hostable, team-shareable release of
notaify.**

## Backlog (post-v1, not yet scheduled)

These are deferred by design (see `plans/notaify-state.md` §4/§6) — listed
here so the direction is visible, not because they're committed:

- Additional sources: Jira/Linear, generic website change detection beyond
  the tracked link list
- Self-hosted / local LLM support (interface already allows this later)
- Slack/Teams and email push notifications
- Mobile app for receiving notifications
- Per-user notification preferences
- Dashboard authentication & multi-tenancy
- Dedicated vector DB (if link volume outgrows pgvector)
- Native per-platform clients (SwiftUI, etc.) if the shared web-tech client
  proves insufficient for platform-native feel

---

To propose a change to this roadmap, open an issue or PR — and if it changes
scope for the current locked design, flag it against `plans/notaify-state.md`
so the design doc and roadmap stay in sync.
