from app.services.vector_store import collection

results = collection.get(
    include=["documents", "metadatas"]
)

print("Total chunks stored:", len(results["ids"]))

for i in range(len(results["ids"])):
    print("\nChunk ID:", results["ids"][i])
    print("Metadata:", results["metadatas"][i])
    print("Text:", results["documents"][i][:150])