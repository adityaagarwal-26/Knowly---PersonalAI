import pytest

from app.services.text_chunker import chunk_text


def test_empty_text():
    result = chunk_text("")

    assert result == []


def test_short_text_creates_one_chunk():
    text = "Machine learning allows computers to learn."

    result = chunk_text(text)

    assert len(result) == 1
    assert result[0]["text"] == text
    assert result[0]["chunk_index"] == 0


def test_long_text_creates_multiple_chunks():
    text = "Machine learning is interesting. " * 500

    result = chunk_text(
        text,
        chunk_size=100,
        overlap=20
    )

    assert len(result) > 1


def test_chunk_size_is_respected():
    text = "Artificial intelligence and machine learning. " * 200

    result = chunk_text(
        text,
        chunk_size=100,
        overlap=20
    )

    for chunk in result:
        assert chunk["token_count"] <= 100


def test_chunk_metadata():
    text = "Deep learning uses neural networks."

    result = chunk_text(text)

    for index, chunk in enumerate(result):
        assert chunk["chunk_index"] == index
        assert "text" in chunk
        assert "token_count" in chunk
        assert chunk["token_count"] > 0


def test_invalid_chunk_size():
    with pytest.raises(ValueError):
        chunk_text("Some text", chunk_size=0)


def test_invalid_overlap():
    with pytest.raises(ValueError):
        chunk_text("Some text", chunk_size=100, overlap=100)

    with pytest.raises(ValueError):
        chunk_text("Some text", chunk_size=100, overlap=-1)
