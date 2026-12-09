import { MessageSquareText, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ChatPanel from "../components/ChatPanel";
import ExploreMap from "../components/map/ExploreMap";
import PreferenceForm from "../components/PreferenceForm";
import ResultCard from "../components/ResultCard";
import { useToast } from "../components/Toast";
import { usePlanner } from "../context/PlannerContext";
import useCatalogue from "../hooks/useCatalogue";
import useFavorites from "../hooks/useFavorites";
import { errorMessage } from "../services/api";
import { travelService } from "../services/travelService";
import { money } from "../utils/formatters";
import { prefsToQuery } from "../utils/prefs";

export default function Planner() {
  const { prefs, setPrefs, results, map, setResults, setChat } = usePlanner();
  const [tab, setTab] = useState("form");
  const [loading, setLoading] = useState(false);
  const [hovered, setHovered] = useState(null);
  const catalogue = useCatalogue();
  const { favorites, toggle } = useFavorites();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const listRef = useRef(null);
  const [pendingAsk, setPendingAsk] = useState(null);

  // The landing page hands over a free-text prompt via ?ask=
  useEffect(() => {
    const ask = new URLSearchParams(location.search).get("ask");
    if (ask) {
      setTab("chat");
      setChat([]);
      setPendingAsk(ask);
      navigate("/planner", { replace: true });
    }
  }, [location.search, navigate, setChat]);

  async function search() {
    setLoading(true);
    try {
      const data = await travelService.recommendations(prefs);
      setResults(data.recommendations, data.map);
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setLoading(false);
    }
  }

  function openTrip(d) {
    navigate(`/trip/${d.id}?${prefsToQuery(prefs)}`);
  }

  // Hovering a map marker scrolls its card into view.
  useEffect(() => {
    if (hovered) document.getElementById(`card-${hovered}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [hovered]);

  return (
    <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-0 lg:h-[calc(100vh-4rem)] lg:grid-cols-[400px_minmax(0,1fr)]">
      {/* Left: input */}
      <aside className="flex min-h-0 min-w-0 flex-col border-line bg-white lg:border-r">
        <div className="px-5 pb-3 pt-5">
          <h1 className="text-2xl font-extrabold">Plan a trip</h1>
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-paper p-1" role="tablist">
            {[
              ["form", "Set preferences", SlidersHorizontal],
              ["chat", "Ask in words", MessageSquareText]
            ].map(([key, label, Icon]) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 font-bold ${tab === key ? "bg-white text-ink shadow-card" : "text-ink-soft"}`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {tab === "form" ? (
            <PreferenceForm prefs={prefs} setPrefs={setPrefs} onSubmit={search} loading={loading} cities={catalogue.cities} />
          ) : (
            <div className="h-[560px] lg:h-full">
              <ChatPanel
                initialPrompt={pendingAsk}
                onPromptUsed={() => setPendingAsk(null)}
                onResults={(recs, m) => setResults(recs, m || map)}
              />
            </div>
          )}
        </div>
      </aside>

      {/* Right: map + results */}
      <section className="flex min-h-0 min-w-0 flex-col">
        <ExploreMap
          className="h-[340px] shrink-0 lg:h-[46%]"
          data={map}
          activeId={hovered}
          onHover={setHovered}
          onSelect={openTrip}
          catalogue={catalogue.destinations}
        />
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-5">
          {results.length ? (
            <>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-2xl font-bold">Best matches from {prefs.from_city}</h2>
                <p className="text-ink-soft">
                  {prefs.days} days, up to {money(prefs.budget)} per person, {prefs.season}
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {results.map((d, i) => (
                  <div id={`card-${d.id}`} key={d.id}>
                    <ResultCard
                      destination={d}
                      rank={i + 1}
                      active={hovered === d.id}
                      budget={prefs.budget}
                      onHover={setHovered}
                      onPlan={openTrip}
                      onFavorite={toggle}
                      favorite={favorites.includes(d.name)}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : loading ? (
            <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-line/50" />)}</div>
          ) : (
            <div className="mx-auto max-w-lg py-10 text-center">
              <h2 className="text-2xl font-bold">{catalogue.destinations.length || 16} places on the map, waiting</h2>
              <p className="mt-2 text-ink-soft">
                Set your preferences and press Find destinations, or describe your trip in words. Matches appear here and on the map, ranked with the reasons why.
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
