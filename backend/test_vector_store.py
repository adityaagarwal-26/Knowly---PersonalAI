from app.services.embedding_service import generate_embeddings
from app.services.vector_store import store_chunks, collection

# Sample chunks
chunks = [
    {
        "chunk_index": 0,
        "text": "Machine learning allows computers to learn patterns from data.",
        "token_count": 12
    },
    {
        "chunk_index": 1,
        "text": "Neural networks are inspired by the human brain.",
        "token_count": 10
    },
    {
        "chunk_index": 2,
        "text": "Databases store and organize information.",
        "token_count": 8
    }
]

# Generate embeddings
texts = [chunk["text"] for chunk in chunks]
embeddings = generate_embeddings(texts)

# Store in ChromaDB
total = store_chunks(
    document_id=999,
    filename="sample_test.txt",
    chunks=chunks,
    embeddings=embeddings
)

print("Chunks stored:", total)

# Check stored records
results = collection.get(
    where={"document_id": 999},
    include=["documents", "metadatas"]
)

print("Retrieved records:", len(results["ids"]))
print("Stored text:", results["documents"])
