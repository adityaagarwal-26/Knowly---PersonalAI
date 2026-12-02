import pytest

from fastapi.testclient import TestClient

from app.main import app
import app.routes.documents as documents_routes
import app.routes.chat as chat_routes


@pytest.fixture
def client(monkeypatch):
    # Prevent tests from initializing the real database
    monkeypatch.setattr(
        "app.main.initialize_database",
        lambda: None
    )

    with TestClient(app) as test_client:
        yield test_client


# 1. Test root endpoint
def test_home_endpoint(client):

    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["message"] == (
        "Personal Knowledge Assistant API is running!"
    )


# 2. Test health endpoint
def test_health_endpoint(client):

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


# 3. Test retrieving all documents
def test_list_documents(client, monkeypatch):

    monkeypatch.setattr(
        documents_routes,
        "get_all_documents",
        lambda: [
            {"id": 1, "filename": "notes.pdf"},
            {"id": 2, "filename": "guide.txt"}
        ]
    )

    response = client.get("/documents/")

    assert response.status_code == 200
    assert response.json()["total_documents"] == 2


# 4. Test retrieving a nonexistent document
def test_document_not_found(client, monkeypatch):

    monkeypatch.setattr(
        documents_routes,
        "get_document_by_id",
        lambda document_id: None
    )

    response = client.get("/documents/99999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Document not found"


# 5. Test empty chat question
def test_empty_chat_question(client):

    response = client.post(
        "/chat/",
        json={"question": ""}
    )

    assert response.status_code == 422


# 6. Test chat with whitespace-only question
def test_whitespace_chat_question(client):

    response = client.post(
        "/chat/",
        json={"question": "   "}
    )

    assert response.status_code == 400


# 7. Test chat with nonexistent document
def test_chat_document_not_found(client, monkeypatch):

    monkeypatch.setattr(
        chat_routes,
        "get_document_by_id",
        lambda document_id: None
    )

    response = client.post(
        "/chat/",
        json={
            "question": "Summarize this document.",
            "document_id": 99999
        }
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Document not found"


# 8. Test successful document-specific chat
def test_document_specific_chat(client, monkeypatch):

    monkeypatch.setattr(
        chat_routes,
        "get_document_by_id",
        lambda document_id: {
            "id": document_id,
            "status": "completed"
        }
    )

    monkeypatch.setattr(
        chat_routes,
        "create_conversation",
        lambda title: 10
    )

    monkeypatch.setattr(
        chat_routes,
        "answer_question",
        lambda **kwargs: {
            "answer": "Machine learning is a field of AI.",
            "sources": []
        }
    )

    monkeypatch.setattr(
        chat_routes,
        "save_message",
        lambda *args: 1
    )

    response = client.post(
        "/chat/",
        json={
            "question": "What is machine learning?",
            "document_id": 1,
            "top_k": 3
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["conversation_id"] == 10
    assert data["document_id"] == 1
    assert data["answer"] == (
        "Machine learning is a field of AI."
    )
