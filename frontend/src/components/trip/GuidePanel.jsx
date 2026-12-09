import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "../../services/api";
import { travelService } from "../../services/travelService";
import Answer from "../Answer";

export default function GuidePanel({ destination, fromCity }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

  const suggestions = [
    `When is the best time to visit ${destination.name}?`,
    `How do I get to ${destination.name} from ${fromCity}?`,
    `What food should I try in ${destination.name}?`,
    "Any safety or etiquette tips?"
  ];

  async function ask(question) {
    const text = (question ?? q).trim();
    if (!text || busy) return;
    setQ("");
    setBusy(true);
    setItems((it) => [{ q: text, loading: true }, ...it]);
    try {
      const res = await travelService.askGuide(text, destination.id);
      setItems((it) => [{ q: text, ...res }, ...it.slice(1)]);
    } catch (err) {
      setItems((it) => [{ q: text, answer: errorMessage(err), sources: [] }, ...it.slice(1)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-ink-soft">
        Ask anything about {destination.name}. Answers are drawn from WayfareWise's travel guides and cite the section they came from.
      </p>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <label htmlFor="guide-q" className="sr-only">Question</label>
        <input id="guide-q" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Is it crowded on weekends?" />
        <button type="submit" className="btn-primary w-11 shrink-0 px-0" disabled={busy || !q.trim()} aria-label="Ask"><ArrowUp className="h-5 w-5" /></button>
      </form>
      {items.length === 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => ask(s)} className="rounded-xl border border-line bg-white px-3 py-2 text-left hover:border-peacock">{s}</button>
          ))}
        </div>
      )}
      <div className="mt-4 space-y-4">
        {items.map((it, i) => (
          <article key={`${it.q}-${i}`} className="panel p-4">
            <p className="font-bold">{it.q}</p>
            <div className="mt-2">{it.loading ? <p className="text-ink-faint">Reading the guides…</p> : <Answer text={it.answer} sources={it.sources} />}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
