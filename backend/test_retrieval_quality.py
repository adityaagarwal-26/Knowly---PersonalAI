
from app.services.embedding_service import generate_embedding
from app.services.vector_store import search_chunks

queries = [
    "What is machine learning?",
    "Explain neural networks.",
    "What is the capital of France?",
    "How does photosynthesis work?"
]

for query in queries:

    print("\n" + "=" * 60)
    print("QUERY:", query)

    embedding = generate_embedding(query)

    results = search_chunks(
        query_embedding=embedding,
        top_k=3
    )

    documents = results["documents"][0]
    metadatas = results["metadatas"][0]
    distances = results["distances"][0]

    if not documents:
        print("No documents found.")
        continue

    for i in range(len(documents)):

        print(f"\nResult {i + 1}")
        print("Filename:", metadatas[i]["filename"])
        print("Distance:", round(distances[i], 4))
        print("Relevant:", distances[i] <= 0.45)
        print("Content:", documents[i][:200])
