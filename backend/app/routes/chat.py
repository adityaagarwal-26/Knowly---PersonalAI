from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.config import DEFAULT_TOP_K
from app.services.rag_service import answer_question

from app.database.database import (
    create_conversation,
    save_message,
    get_conversation_messages,
    get_conversation_by_id,
    get_all_conversations,
    get_document_by_id
)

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
            detail="Question cannot be empty"
        )

    try:
        # Validate document if document_id is provided
        if request.document_id is not None:
            document = get_document_by_id(request.document_id)

            if document is None:
                raise HTTPException(
                    status_code=404,
                    detail="Document not found"
                )

            if document["status"] != "completed":
                raise HTTPException(
                    status_code=400,
                    detail="Document is not ready for chat"
                )

        # Create or retrieve conversation
        if request.conversation_id is None:
            conversation_id = create_conversation(
                title=question[:50]
            )
            history = []

        else:
            conversation = get_conversation_by_id(
                request.conversation_id
            )

            if conversation is None:
                raise HTTPException(
                    status_code=404,
                    detail="Conversation not found"
                )

            conversation_id = request.conversation_id
            history = get_conversation_messages(conversation_id)

        # Generate RAG response
        result = answer_question(
            question=question,
            top_k=request.top_k,
            history=history,
            document_id=request.document_id
        )

        # Save conversation messages
        save_message(conversation_id, "user", question)
        save_message(
            conversation_id,
            "assistant",
            result["answer"]
        )

        return {
            "conversation_id": conversation_id,
            "document_id": request.document_id,
            "question": question,
            "answer": result["answer"],
            "sources": result["sources"]
        }

    except HTTPException:
        raise

    except Exception as e:
        print("Chat error:", str(e))

        raise HTTPException(
            status_code=500,
            detail="Something went wrong while generating the answer."
        )


@router.get("/conversations")
def list_conversations():
    conversations = get_all_conversations()

    return {
        "total_conversations": len(conversations),
        "conversations": conversations
    }


@router.get("/conversations/{conversation_id}")
def retrieve_conversation(conversation_id: int):
    conversation = get_conversation_by_id(conversation_id)

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found"
        )

    messages = get_conversation_messages(conversation_id)

    return {
        "conversation": conversation,
        "messages": messages
    }
