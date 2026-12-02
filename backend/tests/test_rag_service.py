import pytest

from app.services import rag_service


def mock_search_results(distances):
    documents = [
        f"Document content for result {i + 1}"
        for i in range(len(distances))
    ]

    metadatas = [
        {
            "filename": f"document_{i + 1}.txt",
            "document_id": 100 + i,
            "chunk_index": i
        }
        for i in range(len(distances))
    ]

    return {
        "documents": [documents],
        "metadatas": [metadatas],
        "distances": [distances]
    }


def test_no_relevant_chunks(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        lambda **kwargs: mock_search_results([0.80, 0.90])
    )

    # The LLM should not be called when no chunks are relevant
    monkeypatch.setattr(
        rag_service,
        "generate_response",
        lambda prompt: pytest.fail("LLM should not be called")
    )

    result = rag_service.answer_question(
        "What is machine learning?"
    )

    assert "could not find sufficiently relevant" in result["answer"]
    assert result["sources"] == []


def test_relevant_chunks_generate_answer(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        lambda **kwargs: mock_search_results([0.20, 0.30])
    )

    captured_prompts = []

    def fake_generate_response(prompt):
        captured_prompts.append(prompt)
        return "Machine learning allows computers to learn from data."

    monkeypatch.setattr(
        rag_service,
        "generate_response",
        fake_generate_response
    )

    result = rag_service.answer_question(
        "What is machine learning?"
    )

    assert result["answer"] == (
        "Machine learning allows computers to learn from data."
    )

    assert len(result["sources"]) == 2
    assert result["sources"][0]["filename"] == "document_1.txt"
    assert result["sources"][0]["document_id"] == 100
    assert result["sources"][0]["chunk_index"] == 0
    assert result["sources"][0]["source"] == "Source 1"

    assert "[Source 1]" in captured_prompts[0]
    assert "[Source 2]" in captured_prompts[0]
    assert "What is machine learning?" in captured_prompts[0]


def test_relevance_threshold_filters_chunks(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    # First and third chunks are relevant.
    # The second chunk is above the threshold.
    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        lambda **kwargs: mock_search_results(
            [0.20, 0.70, 0.40]
        )
    )

    monkeypatch.setattr(
        rag_service,
        "generate_response",
        lambda prompt: "Answer based on relevant sources."
    )

    result = rag_service.answer_question(
        "Explain the topic."
    )

    assert len(result["sources"]) == 2
    assert result["sources"][0]["filename"] == "document_1.txt"
    assert result["sources"][1]["filename"] == "document_3.txt"


def test_conversation_history_is_included(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        lambda **kwargs: mock_search_results([0.20])
    )

    captured_prompts = []

    def fake_generate_response(prompt):
        captured_prompts.append(prompt)
        return "This is the follow-up answer."

    monkeypatch.setattr(
        rag_service,
        "generate_response",
        fake_generate_response
    )

    history = [
        {
            "role": "user",
            "content": "What is machine learning?"
        },
        {
            "role": "assistant",
            "content": "It is a way for computers to learn patterns."
        }
    ]

    result = rag_service.answer_question(
        question="Give me an example.",
        history=history
    )

    assert result["answer"] == "This is the follow-up answer."
    assert "USER: What is machine learning?" in captured_prompts[0]
    assert "ASSISTANT: It is a way for computers to learn patterns." in captured_prompts[0]


def test_document_id_is_passed_to_retrieval(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    captured_arguments = {}

    def fake_search_chunks(**kwargs):
        captured_arguments.update(kwargs)
        return mock_search_results([0.20])

    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        fake_search_chunks
    )

    monkeypatch.setattr(
        rag_service,
        "generate_response",
        lambda prompt: "Document-specific answer."
    )

    rag_service.answer_question(
        question="Explain this document.",
        document_id=101
    )

    assert captured_arguments["document_id"] == 101


def test_document_scoped_broad_question_uses_selected_doc_chunks(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        lambda **kwargs: mock_search_results([0.85])
    )

    monkeypatch.setattr(
        rag_service,
        "generate_response",
        lambda prompt: "This document covers the requested topic."
    )

    result = rag_service.answer_question(
        question="What is this PDF about?",
        document_id=101
    )

    assert result["answer"] == "This document covers the requested topic."
    assert len(result["sources"]) == 1


def test_keyword_fallback_recovers_relevant_chunk(monkeypatch):
    monkeypatch.setattr(
        rag_service,
        "generate_embedding",
        lambda question: [0.1, 0.2, 0.3]
    )

    monkeypatch.setattr(
        rag_service,
        "search_chunks",
        lambda **kwargs: {
            "documents": [["Export strategy for Indian handicrafts in Europe."]],
            "metadatas": [[{
                "filename": "handicraft_strategy.pdf",
                "document_id": 19,
                "chunk_index": 0,
            }]],
            "distances": [[0.73]],
        }
    )

    monkeypatch.setattr(
        rag_service,
        "generate_response",
        lambda prompt: "The export strategy targets European markets."
    )

    result = rag_service.answer_question(
        question="Explain the strategy of this business"
    )

    assert result["answer"] == "The export strategy targets European markets."
    assert len(result["sources"]) == 1

