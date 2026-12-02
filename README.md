
# Personal Knowledge AI Assistant

An AI-powered personal knowledge management system that allows users to upload documents, search their contents semantically, and ask questions using Retrieval-Augmented Generation (RAG).

## Overview

Personal Knowledge AI Assistant transforms static documents into an interactive knowledge base.

Users can upload PDF, DOCX, and TXT files. The application extracts text, divides it into smaller chunks, generates vector embeddings, and stores them in a vector database.

When a user asks a question, the system retrieves relevant document chunks and uses a locally running Large Language Model (LLM) to generate a context-aware answer with source references.

## Features

- Document upload and processing (PDF, DOCX, TXT)
- Automatic text extraction and chunking
- Semantic search using vector embeddings
- Retrieval-Augmented Generation (RAG)
- Source references for generated answers
- Document-specific question answering
- Persistent conversation history
- Local LLM inference using Ollama
- SQLite metadata and conversation storage
- ChromaDB vector storage
- Automated backend tests

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| LLM | Ollama, Llama 3.2 |
| Embeddings | Sentence Transformers |
| Embedding Model | all-MiniLM-L6-v2 |
| Vector Database | ChromaDB |
| Relational Database | SQLite |
| Document Processing | PyMuPDF, python-docx |
| Text Chunking | tiktoken |
| API Testing | Pytest, HTTPX |

## Architecture

Document ingestion:

1. User uploads a document.
2. FastAPI receives and validates the file.
3. Text is extracted from the document.
4. Extracted text is divided into overlapping chunks.
5. Sentence Transformers generates embeddings.
6. ChromaDB stores the chunks and their embeddings.
7. SQLite stores document metadata.

Question answering:

1. User submits a question.
2. The question is converted into an embedding.
3. ChromaDB retrieves semantically similar chunks.
4. A relevance threshold filters retrieved results.
5. Relevant context is passed to the local LLM.
6. The LLM generates an answer grounded in document context.
7. The API returns the answer and source references.

## Project Structure

```text
personal_AI/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── database/
│   │   ├── utils/
│   │   ├── config.py
│   │   └── main.py
│   ├── tests/
│   ├── uploads/
│   ├── chroma_db/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
├── .gitignore
└── README.md
```

## Backend Setup

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd personal_AI
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

Activate it on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

### 3. Install dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 4. Configure environment variables

Copy `.env.example` to `.env` inside the backend directory.

Update the values if required.

### 5. Install Ollama and download the model

Install Ollama, then run:

```bash
ollama pull llama3.2:3b
```

Ensure the Ollama service is running.

### 6. Start the backend

From the backend directory:

```bash
uvicorn app.main:app --reload
```

The API will be available at:

http://127.0.0.1:8000

Interactive API documentation:

http://127.0.0.1:8000/docs

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API welcome message |
| GET | `/health` | Health check |
| POST | `/documents/upload` | Upload a document |
| GET | `/documents/` | List documents |
| GET | `/documents/{id}` | Retrieve document |
| DELETE | `/documents/{id}` | Delete document |
| POST | `/search/` | Semantic document search |
| POST | `/chat/` | Ask questions using RAG |
| GET | `/chat/conversations` | List conversations |
| GET | `/chat/conversations/{id}` | Retrieve conversation history |

## Running Tests

From the backend directory:

```bash
python -m pytest -v
```

## Future Enhancements

- React-based frontend
- Improved document retrieval and reranking
- Streaming LLM responses
- OCR support for scanned PDFs
- User authentication
- Cloud deployment
- Docker support

## Project Status

Backend implementation and automated testing completed. Frontend development is planned next.
