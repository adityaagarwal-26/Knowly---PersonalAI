
from app.services.rag_service import answer_question

history = [
    {
        "role": "user",
        "content": "What is machine learning?"
    },
    {
        "role": "assistant",
        "content": "Machine learning enables computers to learn from data."
    }
]

result = answer_question(
    question="What are its applications?",
    top_k=3,
    history=history
)

print("ANSWER:")
print(result["answer"])

print("\nSOURCES:")
for source in result["sources"]:
    print(source["filename"], source["chunk_index"])
