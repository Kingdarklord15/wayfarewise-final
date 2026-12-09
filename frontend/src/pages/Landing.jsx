import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ExploreMap from "../components/map/ExploreMap";
import useCatalogue from "../hooks/useCatalogue";

const EXAMPLES = [
  "Quiet hills for 3 days from Delhi, under ₹12k",
  "Honeymoon by the water in February",
  "Snow and adventure with friends, a week",
  "Temples, food and old streets on a budget"
];

const STEPS = [
  ["Say what you want", "Fill in a few preferences or just describe the trip. Budget, days, season, mood, who's coming."],
  ["Compare real matches", "Every destination is scored on the same factors, with the cost worked out from your city. You see why each one ranks where it does."],
  ["Get a plan on the map", "Open a match for a day-by-day route, stays, a budget split and live weather. Ask the guide anything; it shows where the answer came from."]
];

export default function Landing() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const catalogue = useCatalogue();

  const go = (text) => {
    const t = (text ?? prompt).trim();
    navigate(t ? `/planner?ask=${encodeURIComponent(t)}` : "/planner");
  };

  return (
    <main>
      <section className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 lg:grid-cols-[minmax(0,560px)_1fr] lg:items-center lg:px-8 lg:py-14">
        <div>
          <h1 className="font-display text-[2.75rem] font-extrabold leading-[1.02] sm:text-6xl">
            Tell us the trip.
            <br />
            We'll find the place.
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg text-ink-soft">
            WayfareWise weighs {catalogue.destinations.length || 16} Indian destinations against your budget, season, mood and company, then lays out a day-by-day plan on a map.
          </p>

          <form
            className="mt-7 flex items-center gap-2 rounded-2xl border-2 border-ink bg-white p-2 shadow-card focus-within:border-peacock"
            onSubmit={(e) => { e.preventDefault(); go(); }}
          >
            <label htmlFor="hero-ask" className="sr-only">Describe your trip</label>
            <input
              id="hero-ask"
              className="h-12 flex-1 bg-transparent px-3 text-lg outline-none placeholder:text-ink-faint"
              placeholder="Describe your trip…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button type="submit" className="btn-primary h-12 px-5 text-lg">
              Plan it <ArrowUp className="h-5 w-5 rotate-45" />
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <button key={e} type="button" onClick={() => go(e)} className="chip-off">{e}</button>
            ))}
          </div>
          <p className="mt-6 text-ink-soft">
            Prefer knobs and sliders? <Link to="/planner" className="font-bold text-peacock underline">Open the planner</Link>.
          </p>
        </div>

        <div className="relative h-[420px] overflow-hidden rounded-3xl border border-line shadow-lift lg:h-[600px]">
          <ExploreMap className="h-full" catalogue={catalogue.destinations} onSelect={(d) => navigate(`/trip/${d.id}`)} />
          <p className="pointer-events-none absolute bottom-4 left-4 z-[500] rounded-xl bg-white/95 px-3 py-2 text-sm font-bold shadow-card">
            Tap a pin to open a sample plan
          </p>
        </div>
      </section>

      <section className="border-t border-line bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-16 lg:px-8">
          <h2 className="text-3xl font-extrabold">How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t-[3px] border-ink pt-4">
                <span className="font-display text-5xl font-extrabold text-marigold">{i + 1}</span>
                <h3 className="mt-2 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t border-line px-5 py-8 text-center text-sm text-ink-faint">
        Costs, stays and timings are estimates for planning. Check prices, permits and road conditions before you book.
      </footer>
    </main>
  );
}
