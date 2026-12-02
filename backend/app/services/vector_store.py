from pathlib import Path

import chromadb
from chromadb.config import Settings

# Persistent storage location
BASE_DIR = Path(__file__).resolve().parents[2]
CHROMA_PATH = BASE_DIR / "chroma_db"

# Initialize ChromaDB client with telemetry disabled
client = chromadb.PersistentClient(
    path=str(CHROMA_PATH),
    settings=Settings(anonymized_telemetry=False),
)

# Create or connect to a collection
collection = client.get_or_create_collection(
    name="knowledge_documents",
    metadata={"hnsw:space": "cosine"},
)


def store_chunks(document_id, filename, chunks, embeddings):
    """Store document chunks, embeddings, and metadata in ChromaDB."""
    ids = [
        f"doc_{document_id}_chunk_{chunk['chunk_index']}"
        for chunk in chunks
    ]

    documents = [chunk["text"] for chunk in chunks]

    metadatas = [
        {
            "document_id": document_id,
            "filename": filename,
            "chunk_index": chunk["chunk_index"],
            "token_count": chunk["token_count"],
        }
        for chunk in chunks
    ]

    collection.add(
        ids=ids,
        documents=documents,
        embeddings=embeddings,
        metadatas=metadatas,
    )

    return len(ids)


def search_chunks(query_embedding, top_k=3, document_id=None, document_ids=None):
    total_records = collection.count()

    if total_records == 0:
        return {
            "documents": [[]],
            "metadatas": [[]],
            "distances": [[]],
        }

    where_filter = None

    if document_id is not None:
        where_filter = {"document_id": document_id}
    elif document_ids:
        where_filter = {"document_id": {"$in": document_ids}}

    if where_filter:
        matching = collection.get(where=where_filter, include=[])
        matching_records = len(matching["ids"])
    else:
        matching_records = total_records

    if matching_records == 0:
        return {
            "documents": [[]],
            "metadatas": [[]],
            "distances": [[]],
        }

    top_k = min(top_k, matching_records)

    return collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        where=where_filter,
        include=["documents", "metadatas", "distances"],
    )


def delete_document_chunks(document_id):
    collection.delete(where={"document_id": document_id})
    return True


def get_total_chunks():
    return collection.count()
