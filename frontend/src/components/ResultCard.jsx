import { Heart, Users } from "lucide-react";
import { SCORE_LABELS, money } from "../utils/formatters";

const REGION_NAME = { north: "North India", south: "South India", west: "West India", east: "East India", islands: "Andaman Islands" };
const REGION_TINT = { north: "#136F7F", south: "#2F8A4E", west: "#B87700", east: "#6B4FA3", islands: "#2B7BD6" };

export function DestinationImage({ destination, className = "", compact = false }) {
  const tint = REGION_TINT[destination.region] || "#136F7F";
  if (destination.image) {
    return <img src={destination.image} alt="" loading="lazy" className={`object-cover ${className}`} />;
  }
  const initials = (destination.name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2);
  return (
    <div
      className={`relative flex items-end overflow-hidden ${compact ? "justify-center p-2" : "p-4"} ${className}`}
      style={{ background: `linear-gradient(140deg, ${tint} 0%, #10292E 85%)` }}
      aria-hidden
    >
      {/* contour lines, a nod to the map */}
      <svg className="absolute inset-0 h-full w-full opacity-20" preserveAspectRatio="none" viewBox="0 0 200 100">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M-10 ${70 - i * 12} Q 50 ${40 - i * 12} 100 ${62 - i * 12} T 210 ${50 - i * 12}`} fill="none" stroke="#fff" strokeWidth="0.8" />
        ))}
      </svg>
      {compact ? (
        <span className="relative self-center font-display text-3xl font-extrabold text-white">{initials}</span>
      ) : (
        <span className="relative font-bold text-white/85">{REGION_NAME[destination.region] || destination.state}</span>
      )}
    </div>
  );
}

export function ScoreBars({ breakdown }) {
  if (!breakdown) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      {Object.entries(breakdown).map(([key, value]) => (
        <div key={key}>
          <div className="flex justify-between text-ink-soft">
            <dt>{SCORE_LABELS[key] || key}</dt>
            <dd className="font-bold text-ink">{Math.round(value * 100)}</dd>
          </div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-paper">
            <div className="h-full rounded-full" style={{ width: `${Math.max(4, value * 100)}%`, background: value >= 0.8 ? "#2F8A4E" : value >= 0.5 ? "#136F7F" : "#E89B0C" }} />
          </div>
        </div>
      ))}
    </dl>
  );
}

export default function ResultCard({ destination: d, rank, active, budget, onHover, onPlan, onFavorite, favorite }) {
  const cost = d.estimated_cost;
  const over = cost.total > budget;
  return (
    <article
      onMouseEnter={() => onHover?.(d.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(d.id)}
      className={`panel overflow-hidden transition-shadow ${active ? "shadow-lift ring-2 ring-marigold" : "shadow-card"}`}
    >
      <div className="relative">
        <DestinationImage destination={d} className="h-36 w-full" />
        <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-sm font-bold text-ink shadow-card">
          #{rank}, {d.match_score}% match
        </span>
        <button
          type="button"
          onClick={() => onFavorite?.(d)}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white shadow-card"
          aria-label={favorite ? `Remove ${d.name} from favourites` : `Save ${d.name} to favourites`}
          aria-pressed={favorite}
        >
          <Heart className={`h-4 w-4 ${favorite ? "fill-sindoor text-sindoor" : "text-ink"}`} />
        </button>
      </div>

      <div className="p-4">
        <h3 className="text-xl font-bold">{d.name}</h3>
        <p className="text-ink-soft">{d.state}</p>
        <p className="mt-2">{d.why_recommended}</p>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className={`rounded-xl p-2 ${over ? "bg-sindoor-soft" : "bg-leaf-soft"}`}>
            <p className="text-sm text-ink-soft">Est. cost</p>
            <p className="font-bold">{money(cost.total)}</p>
          </div>
          <div className="rounded-xl bg-paper p-2">
            <p className="text-sm text-ink-soft">Crowds</p>
            <p className="flex items-center justify-center gap-1 font-bold"><Users className="h-3.5 w-3.5" />{d.crowd_level}</p>
          </div>
          <div className="rounded-xl bg-paper p-2">
            <p className="text-sm text-ink-soft">Getting there</p>
            <p className="font-bold capitalize">{cost.travel_mode.split(" ")[0].replace("/", " / ")}</p>
          </div>
        </div>

        <details className="group mt-3">
          <summary className="cursor-pointer select-none text-sm font-bold text-peacock">Why this score</summary>
          <div className="mt-2"><ScoreBars breakdown={d.score_breakdown} /></div>
          <p className="mt-2 text-sm text-ink-soft">{d.weather_suggestion}</p>
        </details>

        <button type="button" onClick={() => onPlan(d)} className="btn-dark mt-4 w-full">
          See the plan
        </button>
      </div>
    </article>
  );
}
