# Knowly — Personal Knowledge AI Assistant

A local-first, AI-powered personal knowledge management system that transforms static documents into an interactive RAG (Retrieval-Augmented Generation) workspace. Upload PDFs, Word documents, and text files, search them semantically, and ask grounded questions with source citations — running completely locally with **FastAPI**, **React**, **ChromaDB**, **Sentence Transformers**, and **Ollama**.

---

## Key Features

- **Document Ingestion & Knowledge Library**: Upload `.pdf`, `.docx`, and `.txt` files (up to 10 MB) via drag-and-drop or file picker with client/server validation, file size & chunk tracking, search/type/sort filters, and automatic rollback cleanup if processing fails.
- **Semantic Vector Search & RAG**: Extracts text (`PyMuPDF`, `python-docx`), splits into overlapping token chunks (`tiktoken`), generates local embeddings (`all-MiniLM-L6-v2`), and stores vectors in **ChromaDB**.
- **Document-Scoped Chat**: Ask questions across **All Documents** or restrict retrieval to a single selected document.
- **Persistent Conversation History**: Conversations and source citations are saved in **SQLite**; search past chats, preview messages, delete old threads, or click **Continue in Chat** to pick up where you left off.
- **Rich Chat Experience**: Formatted Markdown & GFM responses, code blocks with one-click copy, collapsible source excerpts, live LLM status indicator, auto-scroll, and retryable error handling.
- **Workspace Dashboard & Settings**: Live counts for documents, conversations, and knowledge chunks; quick upload and chat actions; backend & Ollama connection diagnostics; and persisted user preferences (`Top-K`, source visibility, auto-scroll, compact mode).
- **Responsive UI**: Desktop sidebar and mobile-friendly slide-over navigation drawer.

---

## Architecture

### Document Ingestion Pipeline

```mermaid
flowchart LR
    A["Upload File (.pdf, .docx, .txt)"] --> B["FastAPI Validation & Storage"]
    B --> C["Text Extraction (PyMuPDF / python-docx)"]
    C --> D["Token Chunking (tiktoken)"]
    D --> E["Embeddings (all-MiniLM-L6-v2)"]
    E --> F["ChromaDB Vector Store"]
    B --> G["SQLite Metadata (documents)"]
```

### Question Answering (RAG) Pipeline

```mermaid
flowchart LR
    Q["User Question + Optional Document Scope"] --> E["Query Embedding"]
    E --> V["ChromaDB Cosine Search"]
    V --> F["Relevance Threshold & Keyword Fallback"]
    F --> P["Prompt + History + Context"]
    P --> L["Local LLM (Ollama llama3.2:3b)"]
    L --> R["Markdown Answer + Source Citations"]
```

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite, React Router, Lucide Icons, `react-markdown`, `remark-gfm` |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic |
| **Local LLM** | Ollama (`llama3.2:3b`) |
| **Embeddings** | Sentence Transformers (`sentence-transformers/all-MiniLM-L6-v2`) |
| **Vector Database** | ChromaDB (persistent local storage, cosine distance) |
| **Relational Database** | SQLite (`knowledge.db`) |
| **Document Processing** | PyMuPDF, `python-docx`, `tiktoken` |
| **Testing & Linting** | Pytest, HTTPX, `oxlint` |

---

## Project Structure

```text
Knowly/
├── backend/
│   ├── app/
│   │   ├── database/        # SQLite connection, schema & migrations
│   │   ├── routes/          # FastAPI routers (documents, search, chat, system)
│   │   ├── services/        # Extractor, chunker, embeddings, vector store, RAG, LLM
│   │   ├── config.py        # Environment-backed settings
│   │   └── main.py          # FastAPI app & CORS setup
│   ├── sample_documents/    # Sample text document for quick testing
│   ├── tests/               # Automated Pytest suite
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # Sidebar, MarkdownRenderer
│   │   ├── context/         # Persisted app preferences
│   │   ├── pages/           # Dashboard, Chat, KnowledgeLibrary, History, Settings
│   │   ├── services/        # Backend API client
│   │   └── utils/           # Formatting & file validation helpers
│   ├── index.html
│   └── package.json
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- **Python 3.12+**
- **Node.js 18+** and **npm**
- **Ollama** installed and running locally

Pull the default LLM model:

```bash
ollama pull llama3.2:3b
```

### 1. Backend Setup

```powershell
# From the project root
python -m venv venv
.\venv\Scripts\Activate.ps1

cd backend
pip install -r requirements.txt
Copy-Item .env.example .env
```

Start the FastAPI server:

```powershell
uvicorn app.main:app --reload
```

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Frontend Setup

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | API status message |
| `GET` | `/health` | Health check |
| `GET` | `/system/info` | Model configuration, Ollama status, and workspace stats |
| `POST` | `/documents/upload` | Upload, extract, chunk, embed, and index a document |
| `GET` | `/documents/` | List all uploaded documents |
| `GET` | `/documents/{document_id}` | Retrieve metadata for a single document |
| `DELETE` | `/documents/{document_id}` | Delete document file, SQLite record, and vector chunks |
| `POST` | `/search/` | Semantic search across indexed chunks |
| `POST` | `/chat/` | Ask a question (all documents or scoped to `document_id`) |
| `GET` | `/chat/conversations` | List saved conversations |
| `GET` | `/chat/conversations/{conversation_id}` | Retrieve conversation metadata and messages |
| `DELETE` | `/chat/conversations/{conversation_id}` | Delete a conversation and its messages |

---

## Testing & Quality Checks

### Backend Tests

```powershell
cd backend
..\venv\Scripts\python.exe -m pytest -v
```

### Frontend Lint & Production Build

```powershell
cd frontend
npm run lint
npm run build
```
