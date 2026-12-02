
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes import documents as documents_route


@pytest.fixture
def client(monkeypatch):
    # Prevent the real database from initializing during tests
    monkeypatch.setattr(
        "app.main.initialize_database",
        lambda: None
    )

    with TestClient(app) as test_client:
        yield test_client


def test_successful_document_upload(client, monkeypatch, tmp_path):
    monkeypatch.setattr(documents_route, "UPLOAD_DIR", tmp_path)

    monkeypatch.setattr(
        documents_route,
        "add_document",
        lambda *args: 101
    )

    monkeypatch.setattr(
        documents_route,
        "update_document_status",
        lambda *args: None
    )

    monkeypatch.setattr(
        documents_route,
        "extract_text",
        lambda path: "This is sample document content."
    )

    monkeypatch.setattr(
        documents_route,
        "chunk_text",
        lambda text: [
            {
                "chunk_index": 0,
                "text": text,
                "token_count": 5
            }
        ]
    )

    monkeypatch.setattr(
        documents_route,
        "generate_embeddings",
        lambda texts: [[0.1, 0.2, 0.3]]
    )

    monkeypatch.setattr(
        documents_route,
        "store_chunks",
        lambda **kwargs: 1
    )

    monkeypatch.setattr(
        documents_route,
        "update_chunk_count",
        lambda *args: None
    )

    response = client.post(
        "/documents/upload",
        files={
            "file": (
                "notes.txt",
                b"This is sample document content.",
                "text/plain"
            )
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["document_id"] == 101
    assert data["filename"] == "notes.txt"
    assert data["status"] == "completed"
    assert data["total_chunks"] == 1


def test_unsupported_file_format(client):
    response = client.post(
        "/documents/upload",
        files={
            "file": (
                "notes.exe",
                b"some content",
                "application/octet-stream"
            )
        }
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Unsupported file format"


def test_empty_file_upload(client):
    response = client.post(
        "/documents/upload",
        files={
            "file": (
                "empty.txt",
                b"",
                "text/plain"
            )
        }
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Uploaded file is empty"


def test_oversized_file_upload(client):
    large_content = b"a" * (10 * 1024 * 1024 + 1)

    response = client.post(
        "/documents/upload",
        files={
            "file": (
                "large.txt",
                large_content,
                "text/plain"
            )
        }
    )

    assert response.status_code == 413
    assert response.json()["detail"] == "File size exceeds 10 MB limit"


def test_successful_document_deletion(client, monkeypatch, tmp_path):
    file_path = tmp_path / "notes.txt"
    file_path.write_text("Sample document")

    monkeypatch.setattr(documents_route, "UPLOAD_DIR", tmp_path)

    monkeypatch.setattr(
        documents_route,
        "get_document_by_id",
        lambda document_id: {
            "id": document_id,
            "file_path": str(file_path)
        }
    )

    monkeypatch.setattr(
        documents_route,
        "delete_document_chunks",
        lambda document_id: None
    )

    monkeypatch.setattr(
        documents_route,
        "delete_document",
        lambda document_id: None
    )

    response = client.delete("/documents/101")

    assert response.status_code == 200
    assert response.json()["document_id"] == 101
    assert not file_path.exists()


def test_delete_nonexistent_document(client, monkeypatch):
    monkeypatch.setattr(
        documents_route,
        "get_document_by_id",
        lambda document_id: None
    )

    response = client.delete("/documents/999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Document not found"


def test_upload_processing_failure_cleans_up(
    client,
    monkeypatch,
    tmp_path
):
    monkeypatch.setattr(documents_route, "UPLOAD_DIR", tmp_path)

    monkeypatch.setattr(
        documents_route,
        "add_document",
        lambda *args: 102
    )

    monkeypatch.setattr(
        documents_route,
        "update_document_status",
        lambda *args: None
    )

    monkeypatch.setattr(
        documents_route,
        "extract_text",
        lambda path: (_ for _ in ()).throw(
            ValueError("Extraction failed")
        )
    )

    deleted_chunks = []
    deleted_documents = []

    monkeypatch.setattr(
        documents_route,
        "delete_document_chunks",
        lambda document_id: deleted_chunks.append(document_id)
    )

    monkeypatch.setattr(
        documents_route,
        "delete_document",
        lambda document_id: deleted_documents.append(document_id)
    )

    response = client.post(
        "/documents/upload",
        files={
            "file": (
                "notes.txt",
                b"Some document content",
                "text/plain"
            )
        }
    )

    assert response.status_code == 500
    assert response.json()["detail"] == (
        "Document processing failed. Please try again."
    )

    assert deleted_chunks == [102]
    assert deleted_documents == [102]
    assert list(tmp_path.iterdir()) == []
