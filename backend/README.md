# notaify RAG service

FastAPI + LangChain service providing semantic search/Q&A over a markdown
vault. Embeddings are stored in a local Chroma vector store, scoped per
`vault_id` so one running instance can serve multiple vaults.

- **Embeddings**: OpenAI `text-embedding-3-small`
- **Answer generation**: Anthropic Claude
- **Vector store**: Chroma (local, file-backed at `CHROMA_PERSIST_DIR`)

## Setup

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in OPENAI_API_KEY and ANTHROPIC_API_KEY
```

## Running

```sh
uvicorn app.main:app --reload --port 8000
```

## Testing

```sh
pytest
```

Tests mock the vector store and LLM calls — no API keys or network access
required to run the suite.

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness check |
| `POST` | `/vaults/{vault_id}/documents` | Upsert a file: `{path, content}`. Re-chunks and re-embeds, replacing any prior chunks for that path. |
| `POST` | `/vaults/{vault_id}/documents/move` | Rename/move a file: `{old_path, new_path}`. Updates path metadata without re-embedding. |
| `DELETE` | `/vaults/{vault_id}/documents?path=...` | Remove all chunks for a file. |
| `POST` | `/vaults/{vault_id}/query` | `{question, k}` → retrieves top-`k` chunks and returns `{answer, sources}`. |

`vault_id` is caller-provided (e.g. derived from the vault's local folder
path) and used purely as a metadata filter — there is no auth or tenancy
model yet.

## Out of scope (for now)

- Wiring the Tauri client to call this service.
- Impact analysis (change-detection over retrieved context) — a planned
  follow-on once search is validated.
