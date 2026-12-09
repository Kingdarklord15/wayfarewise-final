import api, { API_BASE, authHeader } from "./api";

const data = (res) => res.data;

async function streamChat(payload, handlers = {}, signal) {
  const response = await fetch(`${API_BASE}/travel/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader() },
    body: JSON.stringify(payload),
    signal
  });
  if (!response.ok || !response.body) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "The assistant is unavailable right now.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const flush = (raw) => {
    const lines = raw.split("\n");
    const name = lines.find((l) => l.startsWith("event:"))?.slice(6).trim() || "message";
    const dataLine = lines.find((l) => l.startsWith("data:"));
    if (!dataLine) return;
    const payload = JSON.parse(dataLine.slice(5).trim());
    if (name === "meta") handlers.onMeta?.(payload);
    if (name === "delta") handlers.onDelta?.(payload.text || "");
    if (name === "done") handlers.onDone?.(payload);
    if (name === "error") throw new Error(payload.message || "Streaming failed");
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";
    events.forEach(flush);
  }
  if (buffer.trim()) flush(buffer);
}

export const travelService = {
  catalogue: () => api.get("/travel/destinations").then(data),
  recommendations: (prefs) => api.post("/travel/recommendations", prefs).then(data),
  plan: (destinationId, prefs) => api.post(`/travel/plan/${destinationId}`, prefs).then(data),
  chat: (payload) => api.post("/travel/chat", payload).then(data),
  streamChat,
  askGuide: (question, destinationId) => api.post("/rag/ask", { question, destination_id: destinationId }).then(data),
  ragStats: () => api.get("/rag/stats").then(data)
};
