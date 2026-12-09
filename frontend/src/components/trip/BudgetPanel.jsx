import { money } from "../../utils/formatters";

const PARTS = [
  ["travel", "Getting there and back", "#136F7F"],
  ["stay", "Stay", "#6B4FA3"],
  ["food", "Food", "#C2413A"],
  ["activities", "Activities and local transport", "#2F8A4E"]
];

export default function BudgetPanel({ budget }) {
  if (!budget) return null;
  const b = budget.breakdown;
  const over = budget.remaining < 0;
  const scale = Math.max(budget.budget, b.total);
  return (
    <div className="space-y-5">
      <div className={`rounded-2xl p-4 ${over ? "bg-sindoor-soft" : "bg-leaf-soft"}`}>
        <p className="text-ink-soft">Estimated cost per traveller</p>
        <p className="font-display text-4xl font-extrabold">{money(b.total)}</p>
        <p className={`mt-1 font-bold ${over ? "text-sindoor" : "text-leaf"}`}>
          {over ? `${money(-budget.remaining)} over your ${money(budget.budget)} budget` : `${money(budget.remaining)} left from your ${money(budget.budget)} budget`}
        </p>
      </div>

      <div>
        <div className="relative flex h-4 overflow-hidden rounded-full bg-paper" aria-hidden>
          {PARTS.map(([key, , color]) => (
            <div key={key} style={{ width: `${(b[key] / scale) * 100}%`, background: color }} />
          ))}
          <div className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${(budget.budget / scale) * 100}%` }} title="Your budget" />
        </div>
        <dl className="mt-3 space-y-2">
          {PARTS.map(([key, label, color]) => (
            <div key={key} className="flex items-center justify-between">
              <dt className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: color }} />{label}</dt>
              <dd className="font-bold">{money(b[key])}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-ink-soft">
          Travel assumes {b.travel_mode}
          {b.distance_km ? ` over about ${b.distance_km.toLocaleString("en-IN")} km` : ""}. Stay uses {b.hotel_used}, shared between two unless you travel solo.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-bold">Ways to spend less</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {budget.tips.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
    </div>
  );
}
