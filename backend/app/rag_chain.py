from functools import lru_cache

from langchain_anthropic import ChatAnthropic
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate

from app.settings import get_settings

PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a helpful assistant answering questions about the user's "
            "personal markdown notes vault. Answer using only the provided context. "
            "If the context doesn't contain the answer, say you don't know.",
        ),
        ("human", "Context:\n{context}\n\nQuestion: {question}"),
    ]
)


@lru_cache
def get_chat_model() -> ChatAnthropic:
    settings = get_settings()
    return ChatAnthropic(model=settings.chat_model, api_key=settings.anthropic_api_key)


def format_context(documents: list[Document]) -> str:
    return "\n\n".join(f"[{doc.metadata.get('path', 'unknown')}]\n{doc.page_content}" for doc in documents)


def answer_question(question: str, documents: list[Document]) -> str:
    chain = PROMPT | get_chat_model()
    result = chain.invoke({"context": format_context(documents), "question": question})
    return result.content
