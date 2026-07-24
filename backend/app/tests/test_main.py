from unittest.mock import patch

from fastapi.testclient import TestClient
from langchain_core.documents import Document

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@patch("app.main.upsert_document")
def test_upsert_document_route_chunks_and_stores(mock_upsert):
    response = client.post(
        "/vaults/my-vault/documents",
        json={"path": "notes/a.md", "content": "# A\n\nSome content."},
    )
    assert response.status_code == 204
    mock_upsert.assert_called_once()
    vault_id, path, chunks = mock_upsert.call_args[0]
    assert vault_id == "my-vault"
    assert path == "notes/a.md"
    assert chunks == ["# A\n\nSome content."]


@patch("app.main.move_document")
def test_move_document_route(mock_move):
    response = client.post(
        "/vaults/my-vault/documents/move",
        json={"old_path": "a.md", "new_path": "b/a.md"},
    )
    assert response.status_code == 204
    mock_move.assert_called_once_with("my-vault", "a.md", "b/a.md")


@patch("app.main.delete_document")
def test_delete_document_route(mock_delete):
    response = client.request(
        "DELETE", "/vaults/my-vault/documents", params={"path": "a.md"}
    )
    assert response.status_code == 204
    mock_delete.assert_called_once_with("my-vault", "a.md")


@patch("app.main.answer_question")
@patch("app.main.query_documents")
def test_query_route_returns_answer_and_sources(mock_query_documents, mock_answer_question):
    mock_query_documents.return_value = [
        Document(page_content="Some retrieved content.", metadata={"path": "notes/a.md"}),
    ]
    mock_answer_question.return_value = "This is the answer."

    response = client.post(
        "/vaults/my-vault/query",
        json={"question": "What did I decide?", "k": 3},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["answer"] == "This is the answer."
    assert body["sources"] == [{"path": "notes/a.md", "excerpt": "Some retrieved content."}]
    mock_query_documents.assert_called_once_with("my-vault", "What did I decide?", 3)
