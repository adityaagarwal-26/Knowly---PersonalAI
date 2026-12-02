import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";

import MarkdownRenderer from "../components/MarkdownRenderer";
import {
  deleteConversation,
  getConversation,
  getConversations,
} from "../services/api";
import { formatDate } from "../utils/formatters";

import "./History.css";

function History() {
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      try {
        const data = await getConversations();
        if (!cancelled) {
          setConversations(data.conversations || []);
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

  async function handleRefresh() {
    try {
      setRefreshing(true);
      setError("");
      const data = await getConversations();
      setConversations(data.conversations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSelectConversation(conversation) {
    try {
      setSelectedConversation(conversation);
      setConfirmDeleteId(null);
      setLoadingMessages(true);
      setMessages([]);
      setError("");

      const data = await getConversation(conversation.id);
      setMessages(data.messages || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMessages(false);
    }
  }

  async function handleDeleteConversation(conversationId) {
    try {
      setDeletingId(conversationId);
      setError("");
      await deleteConversation(conversationId);
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (selectedConversation?.id === conversationId) {
        setSelectedConversation(null);
        setMessages([]);
      }
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const filteredConversations = conversations.filter((conv) =>
    (conv.title || "New Conversation")
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div className="history-page">
      <header className="history-header">
        <div>
          <h1>Conversation History</h1>
          <p>Revisit previous chats or reopen one to continue asking questions.</p>
        </div>

        <button
          type="button"
          className="history-refresh"
          onClick={handleRefresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={16} className={refreshing ? "spin" : ""} />
          <span>Refresh</span>
        </button>
      </header>

      {error && (
        <div className="history-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="history-layout">
        <section className="history-list">
          <div className="history-list-heading">
            <MessageSquare size={17} />
            <h2>Previous Chats ({conversations.length})</h2>
          </div>

          <div className="history-search-box">
            <Search size={15} />
            <input
              type="text"
              placeholder="Filter conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="history-empty">
              <LoaderCircle size={24} className="spin" />
              <p>Loading conversations...</p>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="history-empty">
              <MessageSquare size={30} />
              <h3>
                {conversations.length === 0
                  ? "No conversations yet"
                  : "No matching conversations"}
              </h3>
              <p>
                {conversations.length === 0
                  ? "Start a new chat to ask questions about your documents."
                  : "Try a different search term."}
              </p>
            </div>
          ) : (
            <div className="history-items-scroll">
              {filteredConversations.map((conversation) => (
                <button
                  type="button"
                  key={conversation.id}
                  className={`history-item ${
                    selectedConversation?.id === conversation.id
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => handleSelectConversation(conversation)}
                >
                  <MessageSquare size={17} className="history-item-icon" />

                  <div className="history-item-info">
                    <h3>{conversation.title || "New Conversation"}</h3>
                    <div className="history-item-meta">
                      <span>
                        <Clock size={12} />
                        {formatDate(conversation.updated_at)}
                      </span>
                      {typeof conversation.message_count === "number" && (
                        <span className="history-msg-count">
                          {conversation.message_count} msgs
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="history-detail">
          {!selectedConversation ? (
            <div className="history-empty history-detail-empty">
              <MessageSquare size={36} />
              <h3>Select a conversation</h3>
              <p>
                Choose a previous chat on the left to view its messages or
                reopen it in Chat.
              </p>
            </div>
          ) : (
            <>
              <div className="history-detail-header">
                <div className="history-detail-title-wrap">
                  <h2>{selectedConversation.title || "New Conversation"}</h2>
                  <span>
                    Updated {formatDate(selectedConversation.updated_at)}
                  </span>
                </div>

                <div className="history-detail-actions">
                  <button
                    type="button"
                    className="continue-chat-btn"
                    onClick={() =>
                      navigate(`/chat/${selectedConversation.id}`, {
                        state: {
                          resetKey: `conv-${selectedConversation.id}-${Date.now()}`,
                        },
                      })
                    }
                  >
                    <span>Continue in Chat</span>
                    <ArrowRight size={15} />
                  </button>

                  {confirmDeleteId === selectedConversation.id ? (
                    <div className="confirm-delete-group">
                      <button
                        type="button"
                        className="confirm-delete-yes"
                        onClick={() =>
                          handleDeleteConversation(selectedConversation.id)
                        }
                        disabled={deletingId === selectedConversation.id}
                      >
                        {deletingId === selectedConversation.id
                          ? "Deleting..."
                          : "Confirm"}
                      </button>
                      <button
                        type="button"
                        className="confirm-delete-cancel"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="history-delete-btn"
                      onClick={() =>
                        setConfirmDeleteId(selectedConversation.id)
                      }
                      title="Delete conversation"
                      aria-label="Delete conversation"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>

              {loadingMessages ? (
                <div className="history-empty history-detail-empty">
                  <LoaderCircle size={24} className="spin" />
                  <p>Loading messages...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="history-empty history-detail-empty">
                  <p>This conversation has no messages yet.</p>
                </div>
              ) : (
                <div className="history-messages">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`history-message ${message.role}`}
                    >
                      <strong>
                        {message.role === "user" ? "You" : "Knowly"}
                      </strong>

                      {message.role === "assistant" ? (
                        <MarkdownRenderer content={message.content} />
                      ) : (
                        <p>{message.content}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default History;
