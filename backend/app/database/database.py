import sqlite3
from pathlib import Path
from contextlib import contextmanager

# Database location
BASE_DIR = Path(__file__).resolve().parents[2]
DB_PATH = BASE_DIR / "knowledge.db"


@contextmanager
def get_connection():

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row


    # Enable foreign key enforcement
    conn.execute("PRAGMA foreign_keys = ON")
    
    try:
        yield conn
        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# Create documents table
def initialize_database():

    with get_connection() as conn:

        conn.execute("""
            CREATE TABLE IF NOT EXISTS documents (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                filename TEXT NOT NULL,

                file_type TEXT NOT NULL,

                file_path TEXT NOT NULL,

                upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                total_chunks INTEGER DEFAULT 0,

                status TEXT DEFAULT 'uploaded'

            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                FOREIGN KEY (conversation_id)
                    REFERENCES conversations(id)
                    ON DELETE CASCADE
            )
        """)

def create_conversation(title="New Conversation"):
    with get_connection() as conn:
        cursor = conn.execute("""
            INSERT INTO conversations (title)
            VALUES (?)
        """, (title,))

        return cursor.lastrowid


def save_message(conversation_id, role, content):
    with get_connection() as conn:
        cursor = conn.execute("""
            INSERT INTO messages (
                conversation_id, role, content
            )
            VALUES (?, ?, ?)
        """, (conversation_id, role, content))

        conn.execute("""
            UPDATE conversations
            SET updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, (conversation_id,))

        return cursor.lastrowid


def get_conversation_messages(conversation_id):
    with get_connection() as conn:
        cursor = conn.execute("""
            SELECT id, role, content, created_at
            FROM messages
            WHERE conversation_id = ?
            ORDER BY id ASC
        """, (conversation_id,))

        return [dict(row) for row in cursor.fetchall()]


def get_all_conversations():
    with get_connection() as conn:
        cursor = conn.execute("""
            SELECT * FROM conversations
            ORDER BY updated_at DESC
        """)

        return [dict(row) for row in cursor.fetchall()]


def get_conversation_by_id(conversation_id):
    with get_connection() as conn:
        cursor = conn.execute("""
            SELECT * FROM conversations
            WHERE id = ?
        """, (conversation_id,))

        row = cursor.fetchone()
        return dict(row) if row else None



# Insert a new document
def add_document(filename, file_type, file_path):

    with get_connection() as conn:

        cursor = conn.execute("""
            INSERT INTO documents
            (filename, file_type, file_path)
            VALUES (?, ?, ?)
        """, (filename, file_type, file_path))

        return cursor.lastrowid


# Retrieve all documents
def get_all_documents():

    with get_connection() as conn:

        cursor = conn.execute("""
            SELECT * FROM documents
            ORDER BY upload_date DESC
        """)

        return [dict(row) for row in cursor.fetchall()]


# Update document status
def update_document_status(document_id, status):

    with get_connection() as conn:

        conn.execute("""
            UPDATE documents
            SET status = ?
            WHERE id = ?
        """, (status, document_id))


# Update chunk count
def update_chunk_count(document_id, total_chunks):

    with get_connection() as conn:

        conn.execute("""
            UPDATE documents
            SET total_chunks = ?
            WHERE id = ?
        """, (total_chunks, document_id))

# Retrieve a document using its ID
def get_document_by_id(document_id):

    with get_connection() as conn:

        cursor = conn.execute("""
            SELECT * FROM documents
            WHERE id = ?
        """, (document_id,))

        row = cursor.fetchone()

        return dict(row) if row else None


# Delete a document using its ID
def delete_document(document_id):

    with get_connection() as conn:

        cursor = conn.execute("""
            DELETE FROM documents
            WHERE id = ?
        """, (document_id,))

        return cursor.rowcount > 0
