import { Clock, Lightbulb, MapPin } from "lucide-react";
import { TYPE_STYLE } from "../map/markers";
import { hours } from "../../utils/formatters";

export default function ItineraryPanel({ days, selectedDay, onSelectDay, focusId, onFocus }) {
  return (
    <ol className="space-y-3">
      {days.map((d) => {
        const open = selectedDay === d.day;
        return (
          <li key={d.day} className={`panel overflow-hidden ${open ? "ring-2 ring-ink" : ""}`}>
            <button
              type="button"
              onClick={() => onSelectDay(open ? null : d.day)}
              aria-expanded={open}
              className="flex w-full items-center gap-3 p-4 text-left hover:bg-paper"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg font-extrabold text-white" style={{ background: d.color }}>
                {d.day}
              </span>
              <span className="flex-1">
                <span className="block font-display text-lg font-bold leading-tight">{d.title}</span>
                <span className="text-sm text-ink-soft">
                  {d.stops.length} {d.stops.length === 1 ? "stop" : "stops"}
                  {d.distance_km ? `, ${d.distance_km} km between them` : ""}
                </span>
              </span>
              <span className="text-sm font-bold text-peacock">{open ? "Show all days" : "Show on map"}</span>
            </button>

            <div className="space-y-2 border-t border-line px-4 py-3">
              {[["Morning", d.morning], ["Afternoon", d.afternoon], ["Evening", d.evening]].map(([label, text]) => (
                <p key={label}>
                  <span className="font-bold">{label}. </span>
                  <span className="text-ink-soft">{text}</span>
                </p>
              ))}
              {d.tip && (
                <p className="flex gap-2 rounded-xl bg-marigold-soft p-3 text-sm">
                  <Lightbulb className="h-4 w-4 shrink-0 text-marigold-deep" /> {d.tip}
                </p>
              )}
            </div>

            {open && (
              <ol className="border-t border-line bg-paper/60 px-2 py-2">
                {d.stops.map((s, i) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => onFocus(s.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left ${focusId === s.id ? "bg-white shadow-card" : "hover:bg-white"}`}
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: d.color }}>{i + 1}</span>
                      <span className="flex-1">
                        <span className="block font-bold">{s.name}</span>
                        <span className="flex items-center gap-3 text-sm text-ink-soft">
                          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" style={{ color: TYPE_STYLE[s.type]?.color }} />{TYPE_STYLE[s.type]?.label}</span>
                          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{hours(s.duration_min)}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ol>
  );
}
