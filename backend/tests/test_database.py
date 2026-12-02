import pytest
import sqlite3

from app.database import database


# Create a separate temporary database for every test
@pytest.fixture
def test_db(tmp_path, monkeypatch):

    test_database_path = tmp_path / "test_knowledge.db"

    monkeypatch.setattr(
        database,
        "DB_PATH",
        test_database_path
    )

    database.initialize_database()

    return database


# 1. Test conversation creation
def test_create_conversation(test_db):

    conversation_id = test_db.create_conversation(
        "My First Conversation"
    )

    conversation = test_db.get_conversation_by_id(
        conversation_id
    )

    assert conversation is not None
    assert conversation["title"] == "My First Conversation"


# 2. Test default conversation title
def test_default_conversation_title(test_db):

    conversation_id = test_db.create_conversation()

    conversation = test_db.get_conversation_by_id(
        conversation_id
    )

    assert conversation["title"] == "New Conversation"


# 3. Test saving messages
def test_save_message(test_db):

    conversation_id = test_db.create_conversation()

    message_id = test_db.save_message(
        conversation_id,
        "user",
        "What is machine learning?"
    )

    assert message_id is not None

    messages = test_db.get_conversation_messages(
        conversation_id
    )

    assert len(messages) == 1
    assert messages[0]["role"] == "user"
    assert messages[0]["content"] == "What is machine learning?"


# 4. Test conversation message history
def test_conversation_history(test_db):

    conversation_id = test_db.create_conversation()

    test_db.save_message(
        conversation_id, "user", "Hello"
    )

    test_db.save_message(
        conversation_id, "assistant", "Hi there!"
    )

    messages = test_db.get_conversation_messages(
        conversation_id
    )

    assert len(messages) == 2
    assert messages[0]["role"] == "user"
    assert messages[1]["role"] == "assistant"


# 5. Test retrieving all conversations
def test_get_all_conversations(test_db):

    test_db.create_conversation("Conversation 1")
    test_db.create_conversation("Conversation 2")

    conversations = test_db.get_all_conversations()

    assert len(conversations) == 2


# 6. Test adding and retrieving documents
def test_add_document(test_db):

    document_id = test_db.add_document(
        "notes.pdf",
        "pdf",
        "uploads/notes.pdf"
    )

    document = test_db.get_document_by_id(document_id)

    assert document is not None
    assert document["filename"] == "notes.pdf"
    assert document["file_type"] == "pdf"
    assert document["status"] == "uploaded"


# 7. Test updating document information
def test_update_document(test_db):

    document_id = test_db.add_document(
        "notes.txt",
        "txt",
        "uploads/notes.txt"
    )

    test_db.update_document_status(
        document_id, "completed"
    )

    test_db.update_chunk_count(
        document_id, 5
    )

    document = test_db.get_document_by_id(document_id)

    assert document["status"] == "completed"
    assert document["total_chunks"] == 5


# 8. Test deleting a document
def test_delete_document(test_db):

    document_id = test_db.add_document(
        "notes.pdf",
        "pdf",
        "uploads/notes.pdf"
    )

    result = test_db.delete_document(document_id)

    assert result is True
    assert test_db.get_document_by_id(document_id) is None


# 9. Test invalid conversation ID
def test_invalid_conversation(test_db):

    result = test_db.get_conversation_by_id(99999)

    assert result is None


# 10. Test foreign key enforcement
def test_message_requires_existing_conversation(test_db):

    with pytest.raises(sqlite3.IntegrityError):

        test_db.save_message(
            99999,
            "user",
            "This should fail"
        )


# 11. Test cascading message deletion
def test_delete_conversation_cascades_messages(test_db):

    conversation_id = test_db.create_conversation()

    test_db.save_message(
        conversation_id,
        "user",
        "Hello"
    )

    with test_db.get_connection() as conn:
        conn.execute(
            "DELETE FROM conversations WHERE id = ?",
            (conversation_id,)
        )

    messages = test_db.get_conversation_messages(
        conversation_id
    )

    assert messages == []


def test_save_message_persists_sources_and_file_size(test_db):
    conv_id = test_db.create_conversation("Sources Test")
    sources = [
        {
            "source": "Source 1",
            "filename": "notes.txt",
            "document_id": 1,
            "chunk_index": 0,
        }
    ]
    test_db.save_message(conv_id, "assistant", "Answer", sources)
    messages = test_db.get_conversation_messages(conv_id)

    assert len(messages) == 1
    assert messages[0]["sources"] == sources

    doc_id = test_db.add_document("notes.txt", "txt", "uploads/notes.txt", 1234)
    doc = test_db.get_document_by_id(doc_id)
    assert doc["file_size"] == 1234

    stats = test_db.get_knowledge_stats()
    assert stats["total_documents"] == 1
    assert stats["total_conversations"] == 1

    assert test_db.delete_conversation(conv_id) is True
    assert test_db.get_conversation_by_id(conv_id) is None

