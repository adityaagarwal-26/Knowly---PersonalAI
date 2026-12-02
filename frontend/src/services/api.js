const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export function getApiBaseUrl() {
  return API_BASE_URL;
}

async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw new Error(
      `Unable to reach the backend server at ${API_BASE_URL}. Please ensure the FastAPI server is running.`
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data && typeof data.detail === "string"
        ? data.detail
        : `Request failed with status ${response.status}.`;
    throw new Error(detail);
  }

  return data;
}

export async function sendChatMessage(
  question,
  conversationId = null,
  documentId = null,
  topK = 3
) {
  return requestJson("/chat/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question,
      conversation_id: conversationId,
      document_id: documentId,
      top_k: topK,
    }),
  });
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append("file", file);

  return requestJson("/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export async function getDocuments() {
  return requestJson("/documents/");
}

export async function deleteDocument(documentId) {
  return requestJson(`/documents/${documentId}`, {
    method: "DELETE",
  });
}

export async function getConversations() {
  return requestJson("/chat/conversations");
}

export async function getConversation(conversationId) {
  return requestJson(`/chat/conversations/${conversationId}`);
}

export async function deleteConversation(conversationId) {
  return requestJson(`/chat/conversations/${conversationId}`, {
    method: "DELETE",
  });
}

export async function searchDocuments(query, topK = 3) {
  return requestJson("/search/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      top_k: topK,
    }),
  });
}

export async function getHealth() {
  return requestJson("/health");
}

export async function getSystemInfo() {
  return requestJson("/system/info");
}
