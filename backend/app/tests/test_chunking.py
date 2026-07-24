from app.chunking import chunk_markdown


def test_chunk_markdown_splits_long_content():
    content = "# Heading\n\n" + ("word " * 500)
    chunks = chunk_markdown(content)
    assert len(chunks) > 1
    assert all(len(chunk) <= 1000 for chunk in chunks)


def test_chunk_markdown_returns_single_chunk_for_short_content():
    content = "# Short note\n\nJust a couple sentences."
    chunks = chunk_markdown(content)
    assert chunks == [content]


def test_chunk_markdown_handles_empty_content():
    assert chunk_markdown("") == []
