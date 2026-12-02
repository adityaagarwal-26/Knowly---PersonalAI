import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.config import MAX_FILE_SIZE
from app.database.database import (
    add_document,
    delete_document,
    get_all_documents,
    get_document_by_id,
    update_chunk_count,
    update_document_status,
)
from app.services.document_extractor import extract_text
from app.services.embedding_service import generate_embeddings
from app.services.text_chunker import chunk_text
from app.services.vector_store import delete_document_chunks, store_chunks

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["Documents"])

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    document_id = None
    file_path = None

    try:
        # 1. Validate filename
        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="Filename is required",
            )

        original_filename = Path(file.filename.replace("\\", "/")).name
        if not original_filename:
            raise HTTPException(
                status_code=400,
                detail="Invalid filename",
            )

        extension = Path(original_filename).suffix.lower()

        # 2. Validate file format
        if extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Unsupported file format",
            )

        # 3. Read and validate file size
        content = await file.read(MAX_FILE_SIZE + 1)

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is empty",
            )

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size exceeds 10 MB limit",
            )

        file_size = len(content)

        # 4. Generate a unique storage filename
        stored_filename = f"{uuid.uuid4().hex}{extension}"
        file_path = UPLOAD_DIR / stored_filename

        # 5. Save uploaded file
        file_path.write_bytes(content)

        # 6. Create database record
        document_id = add_document(
            original_filename,
            extension.lstrip("."),
            str(file_path),
            file_size,
        )

        update_document_status(document_id, "processing")

        # 7. Extract text
        extracted_text = extract_text(file_path)

        if not extracted_text.strip():
            raise ValueError("No readable text found in document")

        # 8. Generate chunks
        chunks = chunk_text(extracted_text)

        if not chunks:
            raise ValueError("Document could not be chunked")

        # 9. Generate embeddings
        chunk_texts = [chunk["text"] for chunk in chunks]
        embeddings = generate_embeddings(chunk_texts)

        # 10. Store chunks in ChromaDB
        stored_chunks = store_chunks(
            document_id=document_id,
            filename=original_filename,
            chunks=chunks,
            embeddings=embeddings,
        )

        # 11. Update database metadata
        update_chunk_count(document_id, stored_chunks)
        update_document_status(document_id, "completed")

        return {
            "message": "Document uploaded successfully",
            "document_id": document_id,
            "filename": original_filename,
            "file_type": extension.lstrip("."),
            "file_size": file_size,
            "total_characters": len(extracted_text),
            "total_chunks": stored_chunks,
            "status": "completed",
        }

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception("Document upload error: %s", exc)
        cleanup_errors = []

        if document_id is not None:
            try:
                delete_document_chunks(document_id)
            except Exception as cleanup_error:
                cleanup_errors.append(str(cleanup_error))

        if file_path is not None:
            try:
                if file_path.exists():
                    file_path.unlink()
            except Exception as cleanup_error:
                cleanup_errors.append(str(cleanup_error))

        if document_id is not None:
            if not cleanup_errors:
                try:
                    delete_document(document_id)
                except Exception as cleanup_error:
                    cleanup_errors.append(str(cleanup_error))

            if cleanup_errors:
                try:
                    update_document_status(document_id, "failed")
                except Exception as status_error:
                    logger.error(
                        "Could not update failed status: %s", status_error
                    )

        if cleanup_errors:
            logger.error("Upload cleanup errors: %s", cleanup_errors)

        raise HTTPException(
            status_code=500,
            detail="Document processing failed. Please try again.",
        )

    finally:
        await file.close()


@router.get("/")
def list_documents():
    documents = get_all_documents()
    return {
        "total_documents": len(documents),
        "documents": documents,
    }


@router.get("/{document_id}")
def get_document(document_id: int):
    document = get_document_by_id(document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    return document


@router.delete("/{document_id}")
def remove_document(document_id: int):
    document = get_document_by_id(document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    upload_root = UPLOAD_DIR.resolve()
    file_path = Path(document["file_path"]).resolve()

    if file_path.parent != upload_root:
        raise HTTPException(
            status_code=400,
            detail="Invalid document storage path",
        )

    try:
        delete_document_chunks(document_id)

        if file_path.exists():
            file_path.unlink()

        delete_document(document_id)

        return {
            "message": "Document and associated data deleted successfully",
            "document_id": document_id,
        }

    except Exception as exc:
        logger.exception("Document deletion error: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Document deletion failed",
        )
