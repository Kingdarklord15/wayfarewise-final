import { ArrowUp, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlanner } from "../context/PlannerContext";
import { errorMessage } from "../services/api";
import { travelService } from "../services/travelService";
import Answer from "./Answer";

const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const SUGGESTIONS = [
  "Peaceful mountain weekend from Delhi under 12k",
  "Beach trip for a couple in December, around 30k",
  "Do I need a permit for Pangong lake?",
  "What should I eat in Varanasi?"
];

export default function ChatPanel({ onResults, initialPrompt, onPromptUsed }) {
  const { chat, setChat, prefs, setPrefs } = usePlanner();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef(null);
  const abort = useRef(null);
  const usedPrompt = useRef(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [chat]);

  useEffect(() => {
    if (initialPrompt && usedPrompt.current !== initialPrompt) {
      usedPrompt.current = initialPrompt;
      onPromptUsed?.();
      send(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const patch = (id, fn) => setChat((c) => c.map((m) => (m.id === id ? { ...m, ...fn(m) } : m)));

  async function send(text) {
    const message = (text ?? input).trim();
    if (!message || busy) return;
    setInput("");
    const id = uid("a");
    setChat((c) => [...c, { id: uid("u"), role: "user", text: message }, { id, role: "assistant", text: "", sources: [], streaming: true }]);
    setBusy(true);
    abort.current = new AbortController();
    try {
      await travelService.streamChat(
        { message, preferences: prefs },
        {
          onMeta: (data) => {
            patch(id, () => ({ sources: data.sources }));
            setPrefs((p) => ({ ...p, ...data.trip }));
            onResults?.(data.recommendations, data.map);
          },
          onDelta: (t) => patch(id, (m) => ({ text: m.text + t })),
          onDone: () => patch(id, () => ({ streaming: false }))
        },
        abort.current.signal
      );
    } catch (err) {
      if (err.name === "AbortError") return;
      try {
        const data = await travelService.chat({ message, preferences: prefs });
        patch(id, () => ({ text: data.answer, sources: data.sources, streaming: false }));
        onResults?.(data.recommendations);
      } catch (fallbackErr) {
        patch(id, () => ({ text: errorMessage(fallbackErr), streaming: false, error: true }));
      }
    } finally {
      patch(id, () => ({ streaming: false }));
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto pr-1" aria-live="polite">
        {chat.length === 0 && (
          <div className="rounded-2xl bg-paper p-4">
            <p className="flex items-center gap-2 font-display text-lg font-bold"><Sparkles className="h-5 w-5 text-marigold-deep" /> Describe the trip you want</p>
            <p className="mt-1 text-ink-soft">
              Mention budget, days, season or who's going. Ask practical questions too; answers come from WayfareWise's travel guides, with sources.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-xl border border-line bg-white px-3 py-2 text-left hover:border-peacock">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {chat.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="ml-8 rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-white">{m.text}</div>
          ) : (
            <div key={m.id} className={`mr-2 rounded-2xl rounded-bl-md border px-4 py-3 ${m.error ? "border-sindoor/40 bg-sindoor-soft" : "border-line bg-white"}`}>
              {m.text || !m.streaming ? <Answer text={m.text} sources={m.sources} streaming={m.streaming} /> : <p className="text-ink-faint">Searching guides…</p>}
            </div>
          )
        )}
      </div>

      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {chat.length > 0 && (
          <button type="button" className="btn-ghost h-11 w-11 shrink-0 px-0" onClick={() => setChat([])} aria-label="Clear conversation" title="Clear conversation">
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
        <label className="sr-only" htmlFor="ww-chat">Message</label>
        <textarea
          id="ww-chat"
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="e.g. a snowy week with family"
          className="field h-auto min-h-11 resize-none py-2.5"
        />
        <button type="submit" disabled={busy || !input.trim()} className="btn-primary h-11 w-11 shrink-0 px-0" aria-label="Send">
          <ArrowUp className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
