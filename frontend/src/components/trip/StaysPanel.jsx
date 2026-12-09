import { Check, Gem, Star } from "lucide-react";
import { money, titleCase } from "../../utils/formatters";

export default function StaysPanel({ hotels, gems, onFocus, focusId, destinationId }) {
  return (
    <div className="space-y-6">
      <section>
        <h3 className="text-lg font-bold">Where to stay</h3>
        <p className="text-sm text-ink-soft">Sample stays, ranked for your style and budget. Check live prices before booking.</p>
        <ul className="mt-3 space-y-2">
          {hotels.map((h, i) => {
            const id = `${destinationId}-hotel-${i}`;
            return (
              <li key={h.name}>
                <button
                  type="button"
                  onClick={() => onFocus(id)}
                  className={`panel flex w-full items-center gap-3 p-3 text-left ${focusId === id ? "ring-2 ring-ink" : "hover:border-ink/30"}`}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EEE9F6] font-bold text-[#6B4FA3]">{h.match_score}</span>
                  <span className="flex-1">
                    <span className="block font-bold">{h.name}</span>
                    <span className="flex flex-wrap items-center gap-x-3 text-sm text-ink-soft">
                      <span>{titleCase(h.type)}</span>
                      <span className="flex items-center gap-0.5"><Star className="h-3.5 w-3.5 fill-marigold text-marigold" />{h.rating}</span>
                      {h.within_budget && <span className="flex items-center gap-0.5 text-leaf"><Check className="h-3.5 w-3.5" />In budget</span>}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-bold">{money(h.price)}</span>
                    <span className="text-sm text-ink-soft">a night</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3 className="text-lg font-bold">Hidden gems</h3>
        <p className="text-sm text-ink-soft">Quieter spots most visitors skip.</p>
        <ul className="mt-3 space-y-2">
          {gems.map((g) => {
            const id = g.id;
            return (
              <li key={g.name} className="panel flex gap-3 p-3">
                <Gem className="mt-0.5 h-5 w-5 shrink-0 text-leaf" />
                <div className="flex-1">
                  <p className="font-bold">{g.name}</p>
                  <p className="text-ink-soft">{g.reason}</p>
                </div>
                {id && <button type="button" className="btn-ghost btn-sm self-start" onClick={() => onFocus(id)}>Map</button>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
