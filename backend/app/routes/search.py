from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.config import DEFAULT_TOP_K
from app.services.embedding_service import generate_embedding
from app.services.vector_store import search_chunks


router = APIRouter(prefix="/search", tags=["Search"])


class SearchRequest(BaseModel):
    query: str = Field(min_length=1)
    top_k: int = Field(default=DEFAULT_TOP_K, ge=1, le=10)


@router.post("/")
def search_documents(request: SearchRequest):

    query = request.query.strip()

    if not query:
        raise HTTPException(
            status_code=400,
            detail="Search query cannot be empty"
        )

    # Generate embedding for the user's question
    query_embedding = generate_embedding(query)

    # Retrieve relevant chunks
    results = search_chunks(
        query_embedding=query_embedding,
        top_k=request.top_k
    )

    # Format results
    documents = results["documents"][0]
    metadatas = results["metadatas"][0]
    distances = results["distances"][0]

    search_results = []

    for i in range(len(documents)):
        search_results.append({
            "content": documents[i],
            "filename": metadatas[i]["filename"],
            "document_id": metadatas[i]["document_id"],
            "chunk_index": metadatas[i]["chunk_index"],
            "distance": distances[i]
        })

    return {
        "query": query,
        "total_results": len(search_results),
        "results": search_results
    }
