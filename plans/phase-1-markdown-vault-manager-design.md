# Phase 1 — Local Markdown Vault Manager: Design

Status: **LOCKED** (approved 2026-07-22)

Parent design: `plans/notaify-state.md` §3, §7 Phase 1 — local, single-user
Notion-like markdown vault manager built on Tauri + React/TS, no backend
calls, file I/O behind a swappable abstraction.

## 1. Scope

A Tauri desktop app (macOS first, Windows later) that lets a user open a
local folder ("vault") of `.md` files, browse/organize them in a sidebar
tree, and edit them with a live-rendered markdown editor. Files on disk are
the only source of truth — no client-side database, no network calls, no
sharing, no LLM analysis. Single vault open at a time.

## 2. Project Layout

- Tauri is added directly onto the existing `frontend/` Vite + React 19 + TS
  scaffold via `frontend/src-tauri/` (standard `tauri init` "existing
  frontend" flow) — one React codebase, one Tauri sidecar. No new top-level
  app directory.
- `frontend/src-tauri/` (Rust): Tauri commands implementing the file-I/O
  abstraction (§5) plus app bootstrapping (window config, vault-path
  persistence on the Rust side or via `tauri-plugin-store` — implementer's
  call within this design).
- `frontend/src/` (React/TS): UI — vault picker, file tree, editor pane,
  the `VaultContext` (§7), and the frontend-side file-I/O client that calls
  into Tauri commands.

## 3. Editor

- **Milkdown** (ProseMirror-based WYSIWYG editor built on `remark` for
  markdown parsing/serialization).
- Rationale: gives a live-rendered, Notion/Obsidian-like editing feel
  (closer to "same as Notion" than a raw text editor) while serializing
  through `remark`'s markdown AST, which preserves markdown semantics and
  formatting far more faithfully than a block-JSON model (e.g. BlockNote).
  BlockNote was evaluated and rejected specifically because its block-JSON
  round-trip does not reliably preserve original markdown formatting.
- **Accepted residual risk**: Milkdown's remark round-trip can still
  normalize some formatting on files touched in the app (e.g. minor
  whitespace, escape sequences) — not a byte-for-byte guarantee. This is
  explicitly accepted for Phase 1, consistent with how most markdown WYSIWYG
  editors (including Obsidian's own editor) behave. Files never opened in
  the app are untouched.
- No CodeMirror raw-source editor in Phase 1 (that option was considered and
  rejected in favor of the WYSIWYG feel, given the accepted residual-risk
  tradeoff above).

## 4. Vault Model

- Single vault open at a time. Opening a new folder replaces the current
  vault in the UI (no in-app list of multiple vaults in Phase 1).
- Vault picker: native OS folder-picker dialog via Tauri's dialog plugin.
- Last-opened vault's absolute path is persisted (e.g. via
  `tauri-plugin-store` or a small JSON config file in the app's data dir)
  and auto-reopened on app launch. If the persisted path no longer exists or
  isn't accessible, fall back to the picker.
- No file-system watching in Phase 1: the tree and open file reflect only
  the app's own reads and writes. External changes (another app editing a
  file, git operations) are not detected live — the user must reopen the
  vault or restart the app to see them. This avoids conflict-resolution
  design work in Phase 1 (deferred if it becomes a real pain point).

## 5. File-I/O Abstraction

A TypeScript interface in `frontend/src/` that all UI components call
through — never Tauri APIs directly — so it can be swapped for an
HTTP-backed implementation in a later sharing/sync phase without touching
call sites.

```ts
interface VaultFileSystem {
  pickVaultFolder(): Promise<string | null>; // returns chosen abs path or null if cancelled
  listDirectory(path: string): Promise<VaultEntry[]>; // one level; tree lazily expands
  readFile(path: string): Promise<string>; // raw markdown content
  writeFile(path: string, content: string): Promise<void>;
  createFile(parentPath: string, name: string): Promise<string>; // returns new path
  createDirectory(parentPath: string, name: string): Promise<string>;
  rename(path: string, newName: string): Promise<string>; // same parent, name change only
  move(path: string, newParentPath: string): Promise<string>; // parent change, name unchanged
  delete(path: string): Promise<void>; // file or directory (recursive for dirs)
}

interface VaultEntry {
  name: string;
  path: string; // absolute
  isDirectory: boolean;
}
```

- Phase 1 ships exactly one implementation, `TauriVaultFileSystem`, backed
  by Tauri `invoke` calls to Rust-side commands (`list_directory`,
  `read_file`, `write_file`, `create_file`, `create_directory`, `rename`,
  `move_entry`, `delete_entry`) plus the Tauri dialog plugin for
  `pickVaultFolder`.
- `rename` and `move` are kept as distinct operations (not one overloaded
  "rename" covering both) so drag-and-drop move (§6) and rename-in-place
  have clear, separate semantics — matters once a future HTTP-backed
  implementation needs to map these to distinct backend endpoints.
- Rust-side commands operate only within the currently-open vault root
  (path-traversal guard: reject any resolved path that escapes the vault
  root) since this abstraction will later be exposed to less-trusted
  contexts (e.g. a synced/shared backend).

## 6. File Tree & Move UI

- Sidebar shows the vault's folder/file tree, lazily loaded per directory
  via `listDirectory`.
- Create/rename/delete via context menu (right-click) on a file or folder.
- Move (changing a file/folder's parent) is done via **drag-and-drop** in
  the tree — drag an item onto a target folder to move it there. This is
  the only Phase 1 entry point to the `move` operation (no "Move to..."
  dialog).
- `.md` files render with a file icon + name (extension hidden, matching
  Notion/Obsidian convention). Non-`.md` files present in the vault folder
  are listed (so the tree reflects the real folder) but are not openable in
  the editor in Phase 1.

## 7. State Management

- No external state library. A single `VaultContext` (React Context +
  `useState`/`useReducer`) holds:
  - current vault root path (or `null` if none open)
  - the loaded tree state (expanded directories' children, lazily
    populated)
  - the active open file's path and in-memory content
  - dirty/autosave-in-flight status for the active file
- Rationale: Phase 1's state shape is small and single-threaded (one vault,
  one active file at a time) — adding Zustand/Redux now would be
  speculative for a scope this contained. Revisit if Phase 2's sharing/sync
  state materially increases complexity.

## 8. Save Behavior

- **Debounced autosave**: edits in the Milkdown editor call `writeFile`
  ~1 second after the user stops typing (debounce timer reset on each
  keystroke).
- On switching the active file, or on app close, any pending debounced
  write is flushed immediately (write-before-switch/close) rather than
  discarded.
- No "unsaved changes" indicator needed given autosave — matches
  Notion/Obsidian's default feel.

## 9. Testing

- **Frontend**: Vitest + React Testing Library. `VaultFileSystem` is mocked
  in all component/hook tests (no real Tauri runtime invoked in tests).
  Coverage: tree rendering/expansion, create/rename/delete/move
  interactions, editor content load/save/debounce behavior, vault
  open/persist/reopen flow.
- **Rust**: `cargo test` unit tests for each Tauri command
  (`list_directory`, `read_file`, `write_file`, `create_file`,
  `create_directory`, `rename`, `move_entry`, `delete_entry`), including the
  path-traversal guard (§5), against a temp-directory fixture.
- **Manual verification**: run `tauri dev` and exercise the golden path
  (open vault → browse tree → create/edit/rename/move/delete a file →
  close and reopen app → vault and edits persist) before the phase is
  considered done. No CI/build pipeline changes in this phase beyond what's
  needed to run these test suites locally.

## 10. Explicitly Out of Scope (Phase 1)

- Any network/backend calls, sync, or team sharing (Phase 2).
- LLM impact analysis (Phase 3).
- GitHub/GitLab ingestion (Phase 4).
- Multiple simultaneously-open vaults.
- Live file-system watching / external-change detection.
- Non-markdown file editing (opening/previewing other file types).
- Windows packaging/signing (macOS-first; Windows build validated later per
  ROADMAP.md, not blocking this phase's completion).
- True byte-for-byte markdown fidelity guarantee (accepted residual risk,
  §3) — if this proves unacceptable in practice, revisit the editor choice.

## 11. Code Standards

- TypeScript/React: existing `frontend/` conventions (oxlint config already
  present) apply; no new lint tooling introduced.
- Rust: standard `rustfmt`/`clippy` conventions for the new `src-tauri`
  crate (no prior Rust code in this repo to match against).
- This phase does not touch `backend/` (Java) — the `String fn =
  "methodName"` / `{fn}` logging convention doesn't apply to Phase 1 work.
