import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Filter,
  LoaderCircle,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";

import MarkdownRenderer from "../components/MarkdownRenderer";
import { useSettings } from "../context/settingsContext";
import {
  getConversation,
  getDocuments,
  getSystemInfo,
  sendChatMessage,
  uploadDocument,
} from "../services/api";
import { validateDocumentFile } from "../utils/formatters";

import "./Chat.css";

function SourceItem({ source, defaultExpanded }) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="source-card">
      <button
        type="button"
        className="source-card-header"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <div className="source-card-meta">
          <span className="source-badge">{source.source}</span>
          <strong className="source-filename">{source.filename}</strong>
          <small className="source-chunk">Chunk {source.chunk_index}</small>
        </div>
        {source.content && (
          <span className="source-toggle">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        )}
      </button>

      {expanded && source.content && (
        <p className="source-excerpt">{source.content}</p>
      )}
    </div>
  );
}

function Chat() {
  const { conversationId: routeConversationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { settings } = useSettings();

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(
    routeConversationId ? Number(routeConversationId) : null
  );
  const [conversationTitle, setConversationTitle] = useState("");
  const [documents, setDocuments] = useState([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState(() => {
    const initialDocId = location.state?.documentId;
    return initialDocId ? String(initialDocId) : "";
  });

  const [loading, setLoading] = useState(false);
  const isValidRouteConversation =
    Boolean(routeConversationId) && !Number.isNaN(Number(routeConversationId));
  const [loadingConversation, setLoadingConversation] = useState(
    isValidRouteConversation
  );
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState("");
  const [error, setError] = useState(
    routeConversationId && !isValidRouteConversation
      ? "Invalid conversation ID."
      : ""
  );
  const [failedQuestion, setFailedQuestion] = useState("");
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [llmStatus, setLlmStatus] = useState({
    checked: false,
    connected: false,
    model: "",
  });

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const skipNextLoadForIdRef = useRef(null);

  // Load completed documents and LLM connection status
  useEffect(() => {
    let cancelled = false;

    async function loadDocsAndStatus() {
      const [docsRes, sysRes] = await Promise.allSettled([
        getDocuments(),
        getSystemInfo(),
      ]);

      if (cancelled) return;

      if (docsRes.status === "fulfilled") {
        const completed = (docsRes.value.documents || []).filter(
          (doc) => doc.status === "completed"
        );
        setDocuments(completed);
      }

      if (sysRes.status === "fulfilled") {
        setLlmStatus({
          checked: true,
          connected: Boolean(
            sysRes.value.ollama?.connected &&
              sysRes.value.ollama?.model_available
          ),
          model: sysRes.value.models?.llm_model || "llama3.2:3b",
        });
      } else {
        setLlmStatus({
          checked: true,
          connected: false,
          model: "",
        });
      }
    }

    loadDocsAndStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load existing conversation when reopening from History or Dashboard
  useEffect(() => {
    if (!routeConversationId) {
      return;
    }

    const numericId = Number(routeConversationId);
    if (Number.isNaN(numericId)) {
      return;
    }

    if (skipNextLoadForIdRef.current === numericId) {
      skipNextLoadForIdRef.current = null;
      return;
    }

    let cancelled = false;

    async function loadExistingConversation() {
      try {
        const data = await getConversation(numericId);
        if (!cancelled) {
          setConversationId(numericId);
          setConversationTitle(data.conversation?.title || "Conversation");
          setMessages(data.messages || []);
          setError("");
          setFailedQuestion("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Could not load conversation.");
        }
      } finally {
        if (!cancelled) {
          setLoadingConversation(false);
        }
      }
    }

    loadExistingConversation();
    return () => {
      cancelled = true;
    };
  }, [routeConversationId]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!settings.autoScroll) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: messages.length <= 1 ? "auto" : "smooth",
    });
  }, [messages, loading, settings.autoScroll]);

  const selectedDoc = documents.find(
    (doc) => String(doc.id) === String(selectedDocumentId)
  );

  async function submitQuestion(rawQuestion, appendUserBubble = true) {
    const trimmedQuestion = rawQuestion.trim();
    if (!trimmedQuestion || loading) return;

    if (appendUserBubble) {
      setMessages((prev) => [
        ...prev,
        { role: "user", content: trimmedQuestion },
      ]);
      setQuestion("");
    }

    setError("");
    setFailedQuestion("");
    setLoading(true);

    const activeDocId = selectedDocumentId ? Number(selectedDocumentId) : null;

    try {
      const response = await sendChatMessage(
        trimmedQuestion,
        conversationId,
        activeDocId,
        settings.defaultTopK
      );

      const newConvId = response.conversation_id;
      if (!conversationId && newConvId) {
        skipNextLoadForIdRef.current = newConvId;
        setConversationId(newConvId);
        setConversationTitle(trimmedQuestion.slice(0, 50));
        navigate(`/chat/${newConvId}`, {
          replace: true,
          state: location.state,
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: response.answer,
          sources: response.sources || [],
        },
      ]);
    } catch (err) {
      setError(err.message || "Something went wrong while generating an answer.");
      setFailedQuestion(trimmedQuestion);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitQuestion(question, true);
  }

  function handleRetry() {
    if (!failedQuestion || loading) return;
    submitQuestion(failedQuestion, false);
  }

  function handleStartNewChat() {
    navigate("/chat", { state: { resetKey: Date.now() } });
  }

  async function handleQuickUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateDocumentFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setUploadingFile(true);
    setError("");
    setUploadNotice("");

    try {
      const uploaded = await uploadDocument(file);
      const docsData = await getDocuments();
      const completed = (docsData.documents || []).filter(
        (doc) => doc.status === "completed"
      );
      setDocuments(completed);
      if (uploaded.document_id) {
        setSelectedDocumentId(String(uploaded.document_id));
      }
      setUploadNotice(
        `Uploaded "${uploaded.filename}" (${uploaded.total_chunks} chunks) and scoped chat to it.`
      );
    } catch (err) {
      setError(err.message || "Document upload failed.");
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleCopyAnswer(content, index) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="chat-page">
      <header className="chat-header">
        <div className="chat-header-title">
          <h1>{conversationTitle || "AI Assistant"}</h1>
          <p>
            {conversationId
              ? "Continuing existing conversation"
              : "Ask anything about your knowledge base."}
          </p>
        </div>

        <div className="chat-header-controls">
          {llmStatus.checked && (
            <div
              className={`ai-status ${
                llmStatus.connected ? "online" : "offline"
              }`}
              title={
                llmStatus.connected
                  ? `Connected to ${llmStatus.model}`
                  : "Backend or Ollama LLM is offline"
              }
            >
              <span className="status-dot" />
              <span>
                {llmStatus.connected
                  ? `${llmStatus.model} · Ready`
                  : llmStatus.model
                    ? "Ollama Offline"
                    : "Backend Offline"}
              </span>
            </div>
          )}

          <div className="doc-selector-wrap">
            <Filter size={14} className="doc-selector-icon" />
            <select
              aria-label="Select document scope"
              className="doc-selector"
              value={selectedDocumentId}
              onChange={(e) => setSelectedDocumentId(e.target.value)}
              disabled={loading}
            >
              <option value="">
                All Documents ({documents.length})
              </option>
              {documents.map((doc) => (
                <option key={doc.id} value={String(doc.id)}>
                  {doc.filename}
                </option>
              ))}
            </select>
          </div>

          {conversationId && (
            <button
              type="button"
              className="chat-new-btn"
              onClick={handleStartNewChat}
              title="Start a new chat"
            >
              <Plus size={15} />
              <span>New Chat</span>
            </button>
          )}
        </div>
      </header>

      {(selectedDoc || uploadNotice) && (
        <div className="chat-scope-bar">
          {selectedDoc && (
            <span className="scope-pill">
              <FileText size={13} />
              <span>Restricted to: {selectedDoc.filename}</span>
              <button
                type="button"
                className="scope-clear-btn"
                onClick={() => setSelectedDocumentId("")}
                title="Search all documents"
                aria-label="Clear document filter"
              >
                <X size={13} />
              </button>
            </span>
          )}

          {uploadNotice && (
            <span className="upload-notice-pill">
              <span>{uploadNotice}</span>
              <button
                type="button"
                className="scope-clear-btn"
                onClick={() => setUploadNotice("")}
                aria-label="Dismiss notice"
              >
                <X size={13} />
              </button>
            </span>
          )}
        </div>
      )}

      <div className="chat-messages">
        {loadingConversation ? (
          <div className="chat-state-box">
            <LoaderCircle size={28} className="spin" />
            <p>Loading conversation history...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="welcome-message">
            <div className="welcome-icon">
              <Sparkles size={28} />
            </div>

            <h2>What would you like to know?</h2>

            <p>
              {selectedDoc
                ? `Ask questions specifically about "${selectedDoc.filename}".`
                : "Ask questions across all your uploaded documents and let Knowly find grounded answers."}
            </p>

            {documents.length === 0 ? (
              <div className="welcome-empty-docs">
                <p>No completed documents found in your library yet.</p>
                <Link to="/library" className="welcome-upload-link">
                  Upload your first document
                </Link>
              </div>
            ) : (
              <div className="welcome-suggestions">
                <button
                  type="button"
                  className="suggestion-chip"
                  onClick={() =>
                    setQuestion("Summarize the key points from my documents.")
                  }
                >
                  Summarize key points
                </button>
                <button
                  type="button"
                  className="suggestion-chip"
                  onClick={() =>
                    setQuestion("What are the main topics covered?")
                  }
                >
                  Main topics covered
                </button>
              </div>
            )}
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={message.id ?? index} className={`message ${message.role}`}>
              <div className="message-avatar">
                {message.role === "user" ? (
                  <User size={18} />
                ) : (
                  <Bot size={18} />
                )}
              </div>

              <div className="message-body">
                <div className="message-header-row">
                  <span className="message-role">
                    {message.role === "user" ? "You" : "Knowly"}
                  </span>

                  {message.role === "assistant" && (
                    <button
                      type="button"
                      className="message-copy-btn"
                      onClick={() => handleCopyAnswer(message.content, index)}
                      title="Copy response"
                    >
                      {copiedIndex === index ? (
                        <>
                          <Check size={13} />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {message.role === "assistant" ? (
                  <MarkdownRenderer content={message.content} />
                ) : (
                  <div className="message-content">{message.content}</div>
                )}

                {settings.showSources && message.sources?.length > 0 && (
                  <div className="message-sources">
                    <h4>
                      <FileText size={14} />
                      <span>Sources ({message.sources.length})</span>
                    </h4>

                    <div className="sources-grid">
                      {message.sources.map((source, sourceIndex) => (
                        <SourceItem
                          key={`${source.document_id}-${source.chunk_index}-${sourceIndex}`}
                          source={source}
                          defaultExpanded={settings.expandSourcesByDefault}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="message assistant">
            <div className="message-avatar">
              <Bot size={18} />
            </div>

            <div className="message-body">
              <div className="message-role">Knowly</div>

              <div className="loading-message">
                <div className="typing-dots" aria-hidden="true">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
                <span>
                  {selectedDoc
                    ? `Searching "${selectedDoc.filename}" & generating answer...`
                    : "Searching knowledge base & generating answer..."}
                </span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="chat-error" role="alert">
            <div className="chat-error-content">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>

            <div className="chat-error-actions">
              {failedQuestion && (
                <button
                  type="button"
                  className="chat-retry-btn"
                  onClick={handleRetry}
                  disabled={loading}
                >
                  <RotateCcw size={13} />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                className="chat-dismiss-btn"
                onClick={() => {
                  setError("");
                  setFailedQuestion("");
                }}
                aria-label="Dismiss error"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-container">
        <form className="chat-input-box" onSubmit={handleFormSubmit}>
          <textarea
            placeholder={
              selectedDoc
                ? `Ask a question about ${selectedDoc.filename}...`
                : "Ask a question about your documents... (Shift+Enter for new line)"
            }
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleFormSubmit(e);
              }
            }}
            disabled={loading || loadingConversation}
          />

          <div className="chat-input-actions">
            <div className="chat-input-left">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={handleQuickUpload}
                hidden
              />
              <button
                type="button"
                className="attach-button"
                title="Upload a document (.pdf, .docx, .txt)"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || uploadingFile}
              >
                {uploadingFile ? (
                  <LoaderCircle size={18} className="spin" />
                ) : (
                  <Paperclip size={18} />
                )}
                <span>{uploadingFile ? "Uploading..." : "Attach"}</span>
              </button>
            </div>

            <button
              type="submit"
              className="send-button"
              disabled={!question.trim() || loading || loadingConversation}
              aria-label="Send question"
            >
              <Send size={17} />
            </button>
          </div>
        </form>

        <p className="chat-disclaimer">
          Knowly grounds answers in your uploaded documents (Top {settings.defaultTopK} chunks).
        </p>
      </div>
    </div>
  );
}

export default Chat;
