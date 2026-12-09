import { Minus, Plus, Search } from "lucide-react";
import { OPTIONS } from "../utils/prefs";
import { money, titleCase } from "../utils/formatters";

function Segmented({ label, value, options, onChange }) {
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o} type="button" onClick={() => onChange(o)} aria-pressed={value === o} className={value === o ? "chip-on" : "chip-off"}>
            {titleCase(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function PreferenceForm({ prefs, setPrefs, onSubmit, loading, cities = [] }) {
  const set = (key, value) => setPrefs((p) => ({ ...p, [key]: value }));
  const toggleInterest = (i) =>
    set("interests", prefs.interests.includes(i) ? prefs.interests.filter((x) => x !== i) : [...prefs.interests, i]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 sm:col-span-1">
          <span className="field-label">Starting from</span>
          <input className="field" list="ww-cities" value={prefs.from_city} onChange={(e) => set("from_city", e.target.value)} />
          <datalist id="ww-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <div className="col-span-2 sm:col-span-1">
          <span className="field-label">Days</span>
          <div className="flex h-11 items-center justify-between rounded-xl border border-line bg-white px-1.5">
            <button type="button" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-paper" onClick={() => set("days", Math.max(1, prefs.days - 1))} aria-label="Fewer days"><Minus className="h-4 w-4" /></button>
            <span className="font-bold" aria-live="polite">{prefs.days} {prefs.days === 1 ? "day" : "days"}</span>
            <button type="button" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-paper" onClick={() => set("days", Math.min(14, prefs.days + 1))} aria-label="More days"><Plus className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      <label className="block">
        <span className="field-label flex justify-between">
          <span>Budget per person</span>
          <span className="text-ink">{money(prefs.budget)}</span>
        </span>
        <input type="range" min="5000" max="80000" step="1000" value={prefs.budget} onChange={(e) => set("budget", Number(e.target.value))} className="w-full accent-peacock" />
        <span className="mt-0.5 flex justify-between text-sm text-ink-faint"><span>₹5k</span><span>₹80k</span></span>
      </label>

      <fieldset>
        <legend className="field-label">What do you enjoy? <span className="font-normal text-ink-faint">Pick a few</span></legend>
        <div className="flex flex-wrap gap-1.5">
          {OPTIONS.interests.map((i) => (
            <button key={i} type="button" onClick={() => toggleInterest(i)} aria-pressed={prefs.interests.includes(i)} className={prefs.interests.includes(i) ? "chip-on" : "chip-off"}>
              {titleCase(i)}
            </button>
          ))}
        </div>
      </fieldset>

      <Segmented label="When" value={prefs.season} options={OPTIONS.season} onChange={(v) => set("season", v)} />
      <Segmented label="Who's going" value={prefs.group_type} options={OPTIONS.group_type} onChange={(v) => set("group_type", v)} />
      <Segmented label="Mood" value={prefs.mood} options={OPTIONS.mood} onChange={(v) => set("mood", v)} />
      <Segmented label="Where you like to stay" value={prefs.hotel_type} options={OPTIONS.hotel_type} onChange={(v) => set("hotel_type", v)} />

      <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-lg">
        <Search className="h-5 w-5" />
        {loading ? "Finding places…" : "Find destinations"}
      </button>
    </form>
  );
}
