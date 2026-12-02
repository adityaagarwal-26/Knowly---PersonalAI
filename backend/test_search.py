
from app.services.embedding_service import generate_embedding
from app.services.vector_store import search_chunks

query = "How do computers learn from data?"

# Convert question into embedding
query_embedding = generate_embedding(query)

# Search ChromaDB
results = search_chunks(
    query_embedding=query_embedding,
    top_k=3
)

# Display results
documents = results["documents"][0]
metadatas = results["metadatas"][0]
distances = results["distances"][0]

print("\nSEARCH RESULTS\n")

for i in range(len(documents)):
    print(f"Result {i + 1}")
    print("Filename:", metadatas[i]["filename"])
    print("Document ID:", metadatas[i]["document_id"])
    print("Distance:", distances[i])
    print("Content:", documents[i])
    print("-" * 50)
