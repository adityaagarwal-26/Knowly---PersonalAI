
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes import search as search_route


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(
        "app.main.initialize_database",
        lambda: None
    )

    with TestClient(app) as test_client:
        yield test_client


def test_successful_search(client, monkeypatch):
    # Mock embedding generation
    monkeypatch.setattr(
        search_route,
        "generate_embedding",
        lambda query: [0.1, 0.2, 0.3]
    )

    # Mock ChromaDB search response
    monkeypatch.setattr(
        search_route,
        "search_chunks",
        lambda **kwargs: {
            "documents": [[
                "Machine learning allows computers to learn patterns."
            ]],
            "metadatas": [[
                {
                    "filename": "ml_notes.txt",
                    "document_id": 101,
                    "chunk_index": 0
                }
            ]],
            "distances": [[0.25]]
        }
    )

    response = client.post(
        "/search/",
        json={
            "query": "What is machine learning?",
            "top_k": 3
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["query"] == "What is machine learning?"
    assert data["total_results"] == 1

    result = data["results"][0]

    assert result["filename"] == "ml_notes.txt"
    assert result["document_id"] == 101
    assert result["chunk_index"] == 0
    assert result["distance"] == 0.25


def test_search_with_whitespace_query(client):
    response = client.post(
        "/search/",
        json={"query": "   "}
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Search query cannot be empty"


def test_search_without_query(client):
    response = client.post(
        "/search/",
        json={}
    )

    assert response.status_code == 422


@pytest.mark.parametrize("top_k", [0, 11])
def test_search_invalid_top_k(client, top_k):
    response = client.post(
        "/search/",
        json={
            "query": "machine learning",
            "top_k": top_k
        }
    )

    assert response.status_code == 422


def test_search_with_no_results(client, monkeypatch):
    monkeypatch.setattr(
        search_route,
        "generate_embedding",
        lambda query: [0.1, 0.2, 0.3]
    )

    monkeypatch.setattr(
        search_route,
        "search_chunks",
        lambda **kwargs: {
            "documents": [[]],
            "metadatas": [[]],
            "distances": [[]]
        }
    )

    response = client.post(
        "/search/",
        json={"query": "Some unrelated question"}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_results"] == 0
    assert data["results"] == []
