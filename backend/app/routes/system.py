from fastapi import APIRouter

from app.config import (
    APP_NAME,
    APP_VERSION,
    DEFAULT_TOP_K,
    EMBEDDING_MODEL,
    MAX_FILE_SIZE,
    OLLAMA_MODEL,
    RELEVANCE_THRESHOLD,
)
from app.database.database import get_knowledge_stats
from app.services.llm_service import check_ollama_status
from app.services.vector_store import get_total_chunks

router = APIRouter(prefix="/system", tags=["System"])


@router.get("/info")
def get_system_info():
    stats = get_knowledge_stats()
    stats["vector_chunks"] = get_total_chunks()
    ollama_status = check_ollama_status()

    return {
        "app_name": APP_NAME,
        "app_version": APP_VERSION,
        "models": {
            "llm_model": OLLAMA_MODEL,
            "embedding_model": EMBEDDING_MODEL,
        },
        "config": {
            "relevance_threshold": RELEVANCE_THRESHOLD,
            "default_top_k": DEFAULT_TOP_K,
            "max_file_size": MAX_FILE_SIZE,
        },
        "ollama": ollama_status,
        "stats": stats,
    }
