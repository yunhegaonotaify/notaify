from fastapi import FastAPI

from app.chunking import chunk_markdown
from app.rag_chain import answer_question
from app.schemas import (
    MoveDocumentRequest,
    QueryRequest,
    QueryResponse,
    QuerySource,
    UpsertDocumentRequest,
)
from app.vectorstore import delete_document, move_document, query_documents, upsert_document

app = FastAPI(title="notaify RAG service")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/vaults/{vault_id}/documents", status_code=204)
def upsert_document_route(vault_id: str, body: UpsertDocumentRequest) -> None:
    chunks = chunk_markdown(body.content)
    upsert_document(vault_id, body.path, chunks)


@app.post("/vaults/{vault_id}/documents/move", status_code=204)
def move_document_route(vault_id: str, body: MoveDocumentRequest) -> None:
    move_document(vault_id, body.old_path, body.new_path)


@app.delete("/vaults/{vault_id}/documents", status_code=204)
def delete_document_route(vault_id: str, path: str) -> None:
    delete_document(vault_id, path)


@app.post("/vaults/{vault_id}/query", response_model=QueryResponse)
def query_route(vault_id: str, body: QueryRequest) -> QueryResponse:
    documents = query_documents(vault_id, body.question, body.k)
    answer = answer_question(body.question, documents)
    sources = [
        QuerySource(path=doc.metadata.get("path", "unknown"), excerpt=doc.page_content[:200])
        for doc in documents
    ]
    return QueryResponse(answer=answer, sources=sources)
