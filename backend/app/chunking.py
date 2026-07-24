from langchain_text_splitters import MarkdownTextSplitter

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 150


def chunk_markdown(content: str) -> list[str]:
    """Splits markdown content into overlapping chunks along markdown-aware boundaries."""
    splitter = MarkdownTextSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
    return splitter.split_text(content)
