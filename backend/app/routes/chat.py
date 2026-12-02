import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.config import DEFAULT_TOP_K
from app.database.database import (
    create_conversation,
    delete_conversation,
    get_all_conversations,
    get_conversation_by_id,
    get_conversation_messages,
    get_document_by_id,
    save_message,
)
from app.services.llm_service import LLMServiceError
from app.services.rag_service import answer_question

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])


class ChatRequest(BaseModel):
    question: str = Field(min_length=1)
    conversation_id: int | None = None
    document_id: int | None = None
    top_k: int = Field(default=DEFAULT_TOP_K, ge=1, le=10)


@router.post("/")
def chat(request: ChatRequest):
    question = request.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty",
        )

    try:
        if request.document_id is not None:
            document = get_document_by_id(request.document_id)

            if document is None:
                raise HTTPException(
                    status_code=404,
                    detail="Document not found",
                )

            if document["status"] != "completed":
                raise HTTPException(
                    status_code=400,
                    detail="Document is not ready for chat",
                )

        is_new_conversation = request.conversation_id is None
        if is_new_conversation:
            conversation_id = None
            history = []
        else:
            conversation = get_conversation_by_id(request.conversation_id)

            if conversation is None:
                raise HTTPException(
                    status_code=404,
                    detail="Conversation not found",
                )

            conversation_id = request.conversation_id
            history = get_conversation_messages(conversation_id)

        result = answer_question(
            question=question,
            top_k=request.top_k,
            history=history,
            document_id=request.document_id,
        )

        if is_new_conversation:
            conversation_id = create_conversation(title=question[:50])

        save_message(conversation_id, "user", question)
        save_message(
            conversation_id,
            "assistant",
            result["answer"],
            result.get("sources", []),
        )

        return {
            "conversation_id": conversation_id,
            "document_id": request.document_id,
            "question": question,
            "answer": result["answer"],
            "sources": result["sources"],
        }

    except HTTPException:
        raise

    except LLMServiceError as exc:
        logger.warning("LLM service unavailable: %s", exc)
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        )

    except Exception as exc:
        logger.exception("Chat error: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Something went wrong while generating the answer.",
        )


@router.get("/conversations")
def list_conversations():
    conversations = get_all_conversations()

    return {
        "total_conversations": len(conversations),
        "conversations": conversations,
    }


@router.get("/conversations/{conversation_id}")
def retrieve_conversation(conversation_id: int):
    conversation = get_conversation_by_id(conversation_id)

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    messages = get_conversation_messages(conversation_id)

    return {
        "conversation": conversation,
        "messages": messages,
    }


@router.delete("/conversations/{conversation_id}")
def remove_conversation(conversation_id: int):
    deleted = delete_conversation(conversation_id)

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    return {
        "message": "Conversation deleted successfully",
        "conversation_id": conversation_id,
    }
