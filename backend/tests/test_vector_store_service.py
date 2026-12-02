import chromadb
from chromadb.config import Settings

from app.services import vector_store


def test_search_chunks_with_document_filter(tmp_path, monkeypatch):
    client = chromadb.PersistentClient(
        path=str(tmp_path / "chroma"),
        settings=Settings(anonymized_telemetry=False),
    )
    col = client.get_or_create_collection(
        name="test_knowledge",
        metadata={"hnsw:space": "cosine"},
    )
    monkeypatch.setattr(vector_store, "collection", col)

    vector_store.store_chunks(
        document_id=1,
        filename="doc1.txt",
        chunks=[{"chunk_index": 0, "text": "Alpha content", "token_count": 2}],
        embeddings=[[1.0, 0.0, 0.0]],
    )
    vector_store.store_chunks(
        document_id=2,
        filename="doc2.txt",
        chunks=[{"chunk_index": 0, "text": "Beta content", "token_count": 2}],
        embeddings=[[0.9, 0.1, 0.0]],
    )

    all_res = vector_store.search_chunks([1.0, 0.0, 0.0], top_k=5)
    assert len(all_res["documents"][0]) == 2

    doc1_res = vector_store.search_chunks([1.0, 0.0, 0.0], top_k=5, document_id=1)
    assert doc1_res["documents"][0] == ["Alpha content"]
    assert doc1_res["metadatas"][0][0]["document_id"] == 1

    doc2_res = vector_store.search_chunks([1.0, 0.0, 0.0], top_k=5, document_ids=[2])
    assert doc2_res["documents"][0] == ["Beta content"]

    empty_res = vector_store.search_chunks([1.0, 0.0, 0.0], top_k=5, document_id=999)
    assert empty_res["documents"] == [[]]
