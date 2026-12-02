import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileText,
  Layers,
  LoaderCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";

import {
  getConversations,
  getDocuments,
  getSystemInfo,
  uploadDocument,
} from "../services/api";
import {
  formatDate,
  formatFileSize,
  validateDocumentFile,
} from "../utils/formatters";

import "./Dashboard.css";

function Dashboard() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [documents, setDocuments] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [systemInfo, setSystemInfo] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function fetchDashboardData() {
    const [docsRes, convsRes, sysRes] = await Promise.allSettled([
      getDocuments(),
      getConversations(),
      getSystemInfo(),
    ]);

    let anySuccess = false;
    let firstError = "";

    if (docsRes.status === "fulfilled") {
      setDocuments(docsRes.value.documents || []);
      anySuccess = true;
    } else {
      firstError = docsRes.reason?.message || "Could not load documents.";
    }

    if (convsRes.status === "fulfilled") {
      setConversations(convsRes.value.conversations || []);
      anySuccess = true;
    } else if (!firstError) {
      firstError = convsRes.reason?.message || "Could not load conversations.";
    }

    if (sysRes.status === "fulfilled") {
      setSystemInfo(sysRes.value);
      anySuccess = true;
    }

    setBackendConnected(anySuccess);
    setError(anySuccess ? "" : firstError);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [docsRes, convsRes, sysRes] = await Promise.allSettled([
        getDocuments(),
        getConversations(),
        getSystemInfo(),
      ]);

      if (cancelled) return;

      let anySuccess = false;
      let firstError = "";

      if (docsRes.status === "fulfilled") {
        setDocuments(docsRes.value.documents || []);
        anySuccess = true;
      } else {
        firstError = docsRes.reason?.message || "Could not load documents.";
      }

      if (convsRes.status === "fulfilled") {
        setConversations(convsRes.value.conversations || []);
        anySuccess = true;
      } else if (!firstError) {
        firstError = convsRes.reason?.message || "Could not load conversations.";
      }

      if (sysRes.status === "fulfilled") {
        setSystemInfo(sysRes.value);
        anySuccess = true;
      }

      setBackendConnected(anySuccess);
      setError(anySuccess ? "" : firstError);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRefresh() {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  }

  async function handleQuickUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateDocumentFile(file);
    if (validationError) {
      setError(validationError);
      setNotice("");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");

    try {
      const result = await uploadDocument(file);
      setNotice(
        `Uploaded "${result.filename}" (${result.total_chunks} chunks).`
      );
      await fetchDashboardData();
    } catch (err) {
      setError(err.message || "Document upload failed.");
    } finally {
      setUploading(false);
    }
  }

  const totalDocuments = documents.length;
  const completedDocuments = documents.filter(
    (doc) => doc.status === "completed"
  ).length;
  const totalConversations = conversations.length;
  const totalChunks =
    systemInfo?.stats?.total_chunks ??
    documents.reduce((sum, doc) => sum + (doc.total_chunks || 0), 0);

  const recentDocuments = documents.slice(0, 4);
  const recentConversations = conversations.slice(0, 4);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="greeting">YOUR PERSONAL WORKSPACE</p>
          <h1>Your knowledge, connected.</h1>
          <p className="dashboard-description">
            Upload documents, explore semantic chunks, and ask grounded questions
            with your local AI assistant.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            className="dash-refresh-btn"
            onClick={handleRefresh}
            disabled={loading || refreshing}
          >
            <RefreshCw size={15} className={refreshing ? "spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="dash-alert dash-alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="dash-alert dash-alert-success">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Metrics Grid */}
      <section className="dash-stats-grid" aria-label="Workspace metrics">
        <div className="dash-stat-card">
          <div className="dash-stat-icon docs">
            <FileText size={20} />
          </div>
          <div className="dash-stat-body">
            <span>Total Documents</span>
            <h2>{loading ? "—" : totalDocuments}</h2>
            <small>{completedDocuments} ready for chat</small>
          </div>
        </div>

        <div className="dash-stat-card">
          <div className="dash-stat-icon convs">
            <MessageSquare size={20} />
          </div>
          <div className="dash-stat-body">
            <span>Total Conversations</span>
            <h2>{loading ? "—" : totalConversations}</h2>
            <small>Saved chat sessions</small>
          </div>
        </div>

        <div className="dash-stat-card">
          <div className="dash-stat-icon chunks">
            <Layers size={20} />
          </div>
          <div className="dash-stat-body">
            <span>Knowledge Chunks</span>
            <h2>{loading ? "—" : totalChunks}</h2>
            <small>Indexed vector segments</small>
          </div>
        </div>

        <div className="dash-stat-card">
          <div className="dash-stat-icon engine">
            <Cpu size={20} />
          </div>
          <div className="dash-stat-body">
            <span>AI Engine</span>
            <h2 className="dash-engine-name">
              {systemInfo?.models?.llm_model || "llama3.2:3b"}
            </h2>
            <small className={backendConnected ? "status-ok" : "status-off"}>
              {loading
                ? "Checking..."
                : backendConnected
                  ? systemInfo?.ollama?.connected
                    ? "Backend & Ollama online"
                    : "Backend online · Ollama offline"
                  : "Backend disconnected"}
            </small>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="dash-quick-actions">
        <h2>Quick Actions</h2>
        <div className="dash-actions-grid">
          <button
            type="button"
            className="dash-action-card primary"
            onClick={() => navigate("/chat", { state: { resetKey: Date.now() } })}
          >
            <div className="dash-action-icon">
              <Plus size={20} />
            </div>
            <div className="dash-action-text">
              <strong>Start a New Chat</strong>
              <span>Ask questions across all or specific documents</span>
            </div>
            <ArrowRight size={17} className="dash-action-arrow" />
          </button>

          <button
            type="button"
            className="dash-action-card"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <div className="dash-action-icon">
              {uploading ? (
                <LoaderCircle size={20} className="spin" />
              ) : (
                <Upload size={20} />
              )}
            </div>
            <div className="dash-action-text">
              <strong>
                {uploading ? "Uploading Document..." : "Upload a Document"}
              </strong>
              <span>Add PDF, DOCX, or TXT files up to 10 MB</span>
            </div>
            <ArrowRight size={17} className="dash-action-arrow" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={handleQuickUpload}
            hidden
          />
        </div>
      </section>

      {/* Recent Activity */}
      <section className="dash-panels-grid">
        <div className="dash-panel">
          <div className="dash-panel-header">
            <h3>Recent Documents</h3>
            <Link to="/library" className="dash-panel-link">
              View all
            </Link>
          </div>

          {loading ? (
            <div className="dash-panel-empty">
              <LoaderCircle size={20} className="spin" />
              <span>Loading documents...</span>
            </div>
          ) : recentDocuments.length === 0 ? (
            <div className="dash-panel-empty">
              <FileText size={26} />
              <p>No documents uploaded yet.</p>
              <Link to="/library" className="dash-empty-cta">
                Upload your first document
              </Link>
            </div>
          ) : (
            <div className="dash-list">
              {recentDocuments.map((doc) => (
                <div key={doc.id} className="dash-list-item">
                  <div className="dash-list-info">
                    <strong>{doc.filename}</strong>
                    <span>
                      {doc.file_type.toUpperCase()} ·{" "}
                      {formatFileSize(doc.file_size)} · {doc.total_chunks} chunks
                    </span>
                  </div>
                  {doc.status === "completed" && (
                    <button
                      type="button"
                      className="dash-item-btn"
                      onClick={() =>
                        navigate("/chat", {
                          state: {
                            documentId: doc.id,
                            resetKey: `doc-${doc.id}-${Date.now()}`,
                          },
                        })
                      }
                    >
                      Ask
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dash-panel">
          <div className="dash-panel-header">
            <h3>Recent Conversations</h3>
            <Link to="/history" className="dash-panel-link">
              View all
            </Link>
          </div>

          {loading ? (
            <div className="dash-panel-empty">
              <LoaderCircle size={20} className="spin" />
              <span>Loading conversations...</span>
            </div>
          ) : recentConversations.length === 0 ? (
            <div className="dash-panel-empty">
              <MessageSquare size={26} />
              <p>No conversations started yet.</p>
              <Link to="/chat" className="dash-empty-cta">
                Start chatting
              </Link>
            </div>
          ) : (
            <div className="dash-list">
              {recentConversations.map((conv) => (
                <div key={conv.id} className="dash-list-item">
                  <div className="dash-list-info">
                    <strong>{conv.title || "New Conversation"}</strong>
                    <span>{formatDate(conv.updated_at)}</span>
                  </div>
                  <button
                    type="button"
                    className="dash-item-btn"
                    onClick={() =>
                      navigate(`/chat/${conv.id}`, {
                        state: { resetKey: `conv-${conv.id}-${Date.now()}` },
                      })
                    }
                  >
                    Reopen
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
