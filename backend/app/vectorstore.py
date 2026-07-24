from functools import lru_cache

from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_openai import OpenAIEmbeddings

from app.settings import get_settings

COLLECTION_NAME = "notaify_vault_documents"


@lru_cache
def get_vector_store() -> Chroma:
    settings = get_settings()
    embeddings = OpenAIEmbeddings(
        model=settings.embedding_model, api_key=settings.openai_api_key
    )
    return Chroma(
        collection_name=COLLECTION_NAME,
        embedding_function=embeddings,
        persist_directory=settings.chroma_persist_dir,
    )


def _path_filter(vault_id: str, path: str) -> dict:
    return {"$and": [{"vault_id": vault_id}, {"path": path}]}


def upsert_document(vault_id: str, path: str, chunks: list[str]) -> None:
    """Replaces all chunks for `path` within `vault_id` with the given chunks."""
    store = get_vector_store()
    delete_document(vault_id, path)
    if not chunks:
        return
    documents = [
        Document(page_content=chunk, metadata={"vault_id": vault_id, "path": path})
        for chunk in chunks
    ]
    ids = [f"{vault_id}:{path}:{i}" for i in range(len(chunks))]
    store.add_documents(documents, ids=ids)


def delete_document(vault_id: str, path: str) -> None:
    store = get_vector_store()
    store.delete(where=_path_filter(vault_id, path))


def move_document(vault_id: str, old_path: str, new_path: str) -> None:
    """Updates path metadata for all chunks of a moved/renamed file, without re-embedding."""
    store = get_vector_store()
    existing = store.get(where=_path_filter(vault_id, old_path), include=["metadatas", "documents"])
    ids = existing["ids"]
    if not ids:
        return
    documents = [
        Document(page_content=doc, metadata={"vault_id": vault_id, "path": new_path})
        for doc in existing["documents"]
    ]
    store.delete(ids=ids)
    store.add_documents(documents, ids=ids)


def query_documents(vault_id: str, question: str, k: int) -> list[Document]:
    store = get_vector_store()
    return store.similarity_search(question, k=k, filter={"vault_id": vault_id})
