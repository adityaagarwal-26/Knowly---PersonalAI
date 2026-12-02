import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path

# Database location
BASE_DIR = Path(__file__).resolve().parents[2]
DB_PATH = BASE_DIR / "knowledge.db"


@contextmanager
def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")

    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_column(conn, table_name, column_name, column_def):
    existing = {
        row[1]
        for row in conn.execute(f"PRAGMA table_info({table_name})").fetchall()
    }
    if column_name not in existing:
        conn.execute(
            f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_def}"
        )


def initialize_database():
    with get_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                file_type TEXT NOT NULL,
                file_path TEXT NOT NULL,
                file_size INTEGER DEFAULT 0,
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
                sources_json TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id)
                    REFERENCES conversations(id)
                    ON DELETE CASCADE
            )
        """)

        # Migrate older databases safely
        _ensure_column(conn, "documents", "file_size", "INTEGER DEFAULT 0")
        _ensure_column(conn, "messages", "sources_json", "TEXT")


def create_conversation(title="New Conversation"):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO conversations (title)
            VALUES (?)
            """,
            (title,),
        )
        return cursor.lastrowid


def save_message(conversation_id, role, content, sources=None):
    sources_json = json.dumps(sources) if sources else None
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO messages (
                conversation_id, role, content, sources_json
            )
            VALUES (?, ?, ?, ?)
            """,
            (conversation_id, role, content, sources_json),
        )

        conn.execute(
            """
            UPDATE conversations
            SET updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (conversation_id,),
        )

        return cursor.lastrowid


def get_conversation_messages(conversation_id):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            SELECT id, role, content, sources_json, created_at
            FROM messages
            WHERE conversation_id = ?
            ORDER BY id ASC
            """,
            (conversation_id,),
        )

        messages = []
        for row in cursor.fetchall():
            item = dict(row)
            raw_sources = item.pop("sources_json", None)
            if raw_sources:
                try:
                    item["sources"] = json.loads(raw_sources)
                except json.JSONDecodeError:
                    item["sources"] = []
            else:
                item["sources"] = []
            messages.append(item)

        return messages


def get_all_conversations():
    with get_connection() as conn:
        cursor = conn.execute("""
            SELECT
                c.*,
                COUNT(m.id) AS message_count
            FROM conversations c
            LEFT JOIN messages m ON m.conversation_id = c.id
            GROUP BY c.id
            ORDER BY c.updated_at DESC, c.id DESC
        """)
        return [dict(row) for row in cursor.fetchall()]


def get_conversation_by_id(conversation_id):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            SELECT * FROM conversations
            WHERE id = ?
            """,
            (conversation_id,),
        )
        row = cursor.fetchone()
        return dict(row) if row else None


def delete_conversation(conversation_id):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            DELETE FROM conversations
            WHERE id = ?
            """,
            (conversation_id,),
        )
        return cursor.rowcount > 0


def add_document(filename, file_type, file_path, file_size=0):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO documents
            (filename, file_type, file_path, file_size)
            VALUES (?, ?, ?, ?)
            """,
            (filename, file_type, file_path, file_size),
        )
        return cursor.lastrowid


def get_all_documents():
    with get_connection() as conn:
        cursor = conn.execute("""
            SELECT * FROM documents
            ORDER BY upload_date DESC, id DESC
        """)
        return [dict(row) for row in cursor.fetchall()]


def update_document_status(document_id, status):
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE documents
            SET status = ?
            WHERE id = ?
            """,
            (status, document_id),
        )


def update_chunk_count(document_id, total_chunks):
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE documents
            SET total_chunks = ?
            WHERE id = ?
            """,
            (total_chunks, document_id),
        )


def get_document_by_id(document_id):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            SELECT * FROM documents
            WHERE id = ?
            """,
            (document_id,),
        )
        row = cursor.fetchone()
        return dict(row) if row else None


def delete_document(document_id):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            DELETE FROM documents
            WHERE id = ?
            """,
            (document_id,),
        )
        return cursor.rowcount > 0


def get_knowledge_stats():
    with get_connection() as conn:
        doc_row = conn.execute("""
            SELECT
                COUNT(*) AS total_documents,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_documents,
                COALESCE(SUM(total_chunks), 0) AS total_chunks,
                COALESCE(SUM(file_size), 0) AS total_size
            FROM documents
        """).fetchone()

        conv_row = conn.execute("""
            SELECT COUNT(*) AS total_conversations
            FROM conversations
        """).fetchone()

        return {
            "total_documents": doc_row["total_documents"] or 0,
            "completed_documents": doc_row["completed_documents"] or 0,
            "total_chunks": doc_row["total_chunks"] or 0,
            "total_size": doc_row["total_size"] or 0,
            "total_conversations": conv_row["total_conversations"] or 0,
        }
