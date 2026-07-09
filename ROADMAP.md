# notaify Roadmap

This page tracks planned versions for notaify so the team (and the open-source
community) can see what's shipped, what's next, and what's deferred. Detailed
architecture and phase execution tracking lives in
[`plans/notaify-state.md`](plans/notaify-state.md) — this page is the
shareable, version-oriented summary of that plan.

Status legend: ✅ Done · 🚧 In Progress · 📋 Planned

## v0.1.0 — Foundations
Status: 📋 Planned

- Repo scaffold: LICENSE (Apache-2.0), README, `.gitignore`
- Docker Compose skeleton (backend + Postgres + frontend)
- Spring Boot project skeleton
- React + TypeScript project skeleton
- Postgres + pgvector setup

## v0.2.0 — GitHub Ingestion & LLM Impact Analysis
Status: 📋 Planned

- GitHub webhook endpoint (push events)
- Diff extraction and raw event persistence
- Pluggable `LlmClient` interface with cloud implementation
- LLM-based impact analysis: what changed, what's missing, who's impacted

## v0.3.0 — Website Link Indexing & Cross-Check
Status: 📋 Planned

- `links.yaml` loader for the tracked website link list
- Incremental re-indexing (ETag / Last-Modified / content-hash — only
  re-embed changed pages, not full re-crawls)
- Embedding storage in pgvector
- Git-triggered cross-check: diff embedding → vector similarity shortlist →
  LLM relevance confirmation

## v1.0.0 — Dashboard & Self-Hosting
Status: 📋 Planned

- REST API for flagged impact items
- React dashboard UI (what changed, what's missing, who's impacted, related
  links)
- Docker Compose packaging for one-command self-hosting
- Setup docs and contribution guide

**v1.0.0 is the first complete, self-hostable release of notaify.**

## Backlog (post-v1, not yet scheduled)

These are deferred by design (see `plans/notaify-state.md` §4) — listed here
so the direction is visible, not because they're committed:

- Additional sources: Jira/Linear, generic website change detection beyond
  the tracked link list
- Self-hosted / local LLM support (interface already allows this later)
- Slack/Teams and email push notifications
- Mobile app for receiving notifications
- Per-user notification preferences
- Dashboard authentication & multi-tenancy
- Dedicated vector DB (if link volume outgrows pgvector)

---

To propose a change to this roadmap, open an issue or PR — and if it changes
scope for the current locked design, flag it against `plans/notaify-state.md`
so the design doc and roadmap stay in sync.
