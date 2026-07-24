from pydantic import BaseModel


class UpsertDocumentRequest(BaseModel):
    path: str
    content: str


class MoveDocumentRequest(BaseModel):
    old_path: str
    new_path: str


class QueryRequest(BaseModel):
    question: str
    k: int = 5


class QuerySource(BaseModel):
    path: str
    excerpt: str


class QueryResponse(BaseModel):
    answer: str
    sources: list[QuerySource]
