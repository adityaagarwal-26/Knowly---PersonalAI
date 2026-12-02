import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import {
  deleteDocument,
  getDocuments,
  uploadDocument,
} from "../services/api";
import {
  formatDate,
  formatFileSize,
  validateDocumentFile,
} from "../utils/formatters";

import "./KnowledgeLibrary.css";

const TYPE_FILTERS = ["all", "pdf", "docx", "txt"];

function KnowledgeLibrary() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingInfo, setUploadingInfo] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      try {
        const data = await getDocuments();
        if (!cancelled) {
          setDocuments(data.documents || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshDocuments() {
    try {
      setRefreshing(true);
      setError("");
      const data = await getDocuments();
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  async function processFileUpload(file) {
    if (!file || uploading) return;

    const validationError = validateDocumentFile(file);
    if (validationError) {
      setError(validationError);
      setMessage("");
      return;
    }

    try {
      setUploading(true);
      setUploadingInfo(
        `Uploading "${file.name}" (${formatFileSize(file.size)}) — extracting, chunking & indexing...`
      );
      setError("");
      setMessage("");

      const result = await uploadDocument(file);

      setMessage(
        `"${result.filename}" uploaded successfully (${formatFileSize(result.file_size)}, ${result.total_chunks} chunks indexed).`
      );

      const data = await getDocuments();
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message || "Document upload failed.");
    } finally {
      setUploading(false);
      setUploadingInfo("");
    }
  }

  function handleFileInputChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    processFileUpload(file);
  }

  function handleDragOver(event) {
    event.preventDefault();
    if (!uploading) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    processFileUpload(file);
  }

  async function handleDelete(documentId) {
    try {
      setDeletingId(documentId);
      setError("");
      setMessage("");

      await deleteDocument(documentId);
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
      setMessage("Document and vector chunks deleted successfully.");
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const totalChunks = documents.reduce(
    (sum, doc) => sum + (doc.total_chunks || 0),
    0
  );
  const totalSize = documents.reduce(
    (sum, doc) => sum + (doc.file_size || 0),
    0
  );
  const completedCount = documents.filter(
    (doc) => doc.status === "completed"
  ).length;

  const filteredDocuments = documents
    .filter((doc) => {
      if (typeFilter !== "all" && doc.file_type.toLowerCase() !== typeFilter) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !doc.filename.toLowerCase().includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "name") {
        return a.filename.localeCompare(b.filename);
      }
      if (sortBy === "chunks") {
        return (b.total_chunks || 0) - (a.total_chunks || 0);
      }
      if (sortBy === "size") {
        return (b.file_size || 0) - (a.file_size || 0);
      }
      return (b.id || 0) - (a.id || 0);
    });

  return (
    <div className="library-page">
      <header className="library-header">
        <div>
          <h1>Knowledge Library</h1>
          <p>
            Upload, organize, and inspect documents in your local knowledge base.
          </p>
        </div>

        <button
          type="button"
          className="upload-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <LoaderCircle size={17} className="spin" />
          ) : (
            <Upload size={17} />
          )}
          <span>{uploading ? "Processing..." : "Upload Document"}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          onChange={handleFileInputChange}
          disabled={uploading}
          hidden
        />
      </header>

      <section className="library-stats">
        <div className="library-stat-card">
          <span>Total Documents</span>
          <h2>{documents.length}</h2>
          <small>{completedCount} ready</small>
        </div>
        <div className="library-stat-card">
          <span>Indexed Chunks</span>
          <h2>{totalChunks}</h2>
          <small>Stored in ChromaDB</small>
        </div>
        <div className="library-stat-card">
          <span>Total File Size</span>
          <h2>{formatFileSize(totalSize)}</h2>
          <small>Max 10 MB per file</small>
        </div>
      </section>

      <div
        className={`upload-dropzone ${isDragging ? "dragging" : ""} ${
          uploading ? "uploading" : ""
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !uploading && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !uploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
      >
        {uploading ? (
          <>
            <LoaderCircle size={24} className="spin dropzone-icon" />
            <p className="dropzone-title">{uploadingInfo}</p>
          </>
        ) : (
          <>
            <Upload size={22} className="dropzone-icon" />
            <p className="dropzone-title">
              Drag &amp; drop a file here, or <span>browse</span>
            </p>
            <small className="dropzone-subtitle">
              Supported formats: PDF, DOCX, TXT · Maximum size: 10 MB
            </small>
          </>
        )}
      </div>

      {message && (
        <div className="library-success">
          <div className="library-alert-body">
            <CheckCircle2 size={16} />
            <span>{message}</span>
          </div>
          <button
            type="button"
            className="alert-close-btn"
            onClick={() => setMessage("")}
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && (
        <div className="library-error" role="alert">
          <div className="library-alert-body">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            className="alert-close-btn"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <section className="documents-section">
        <div className="documents-toolbar">
          <div className="documents-heading">
            <h2>Your Documents ({filteredDocuments.length})</h2>
            <button
              type="button"
              className="refresh-button"
              onClick={refreshDocuments}
              disabled={loading || refreshing}
              title="Refresh documents"
              aria-label="Refresh documents"
            >
              <RefreshCw size={16} className={refreshing ? "spin" : ""} />
            </button>
          </div>

          <div className="documents-controls">
            <div className="library-search">
              <Search size={15} />
              <input
                type="text"
                placeholder="Search by filename..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="type-filter-group" role="group" aria-label="Filter by type">
              {TYPE_FILTERS.map((type) => (
                <button
                  type="button"
                  key={type}
                  className={`type-filter-btn ${
                    typeFilter === type ? "active" : ""
                  }`}
                  onClick={() => setTypeFilter(type)}
                >
                  {type.toUpperCase()}
                </button>
              ))}
            </div>

            <select
              className="library-sort"
              aria-label="Sort documents"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="name">Name (A-Z)</option>
              <option value="chunks">Most chunks</option>
              <option value="size">Largest size</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="library-empty">
            <LoaderCircle size={26} className="spin" />
            <p>Loading documents...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="library-empty">
            <FileText size={36} />
            <h3>
              {documents.length === 0
                ? "No documents uploaded yet"
                : "No matching documents"}
            </h3>
            <p>
              {documents.length === 0
                ? "Upload your first PDF, DOCX, or TXT file to build your knowledge base."
                : "Try clearing your search or changing the file type filter."}
            </p>
          </div>
        ) : (
          <div className="document-list">
            {filteredDocuments.map((document) => (
              <div className="document-card" key={document.id}>
                <div className="document-icon">
                  <FileText size={21} />
                </div>

                <div className="document-info">
                  <h3>{document.filename}</h3>
                  <p>
                    <span className="doc-type-badge">
                      {document.file_type.toUpperCase()}
                    </span>
                    {" · "}
                    <span>{formatFileSize(document.file_size)}</span>
                    {" · "}
                    <span>{document.total_chunks} chunks</span>
                    {" · "}
                    <span>{formatDate(document.upload_date)}</span>
                  </p>
                </div>

                <div className="document-actions">
                  <span className={`document-status ${document.status}`}>
                    {document.status}
                  </span>

                  {document.status === "completed" && (
                    <button
                      type="button"
                      className="chat-doc-button"
                      onClick={() =>
                        navigate("/chat", {
                          state: {
                            documentId: document.id,
                            resetKey: `doc-${document.id}-${Date.now()}`,
                          },
                        })
                      }
                      title="Ask questions about this document"
                    >
                      <MessageSquare size={15} />
                      <span>Chat</span>
                    </button>
                  )}

                  {confirmDeleteId === document.id ? (
                    <div className="doc-confirm-group">
                      <button
                        type="button"
                        className="doc-confirm-yes"
                        onClick={() => handleDelete(document.id)}
                        disabled={deletingId === document.id}
                      >
                        {deletingId === document.id ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        type="button"
                        className="doc-confirm-cancel"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deletingId === document.id}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="delete-document-button"
                      onClick={() => setConfirmDeleteId(document.id)}
                      title="Delete document"
                      aria-label={`Delete ${document.filename}`}
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default KnowledgeLibrary;
