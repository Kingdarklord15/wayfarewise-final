import { ArrowLeft, BookmarkPlus, CalendarDays, Heart, Link2, Users, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import TripMap from "../components/map/TripMap";
import { DestinationImage, ScoreBars } from "../components/ResultCard";
import { useToast } from "../components/Toast";
import BudgetPanel from "../components/trip/BudgetPanel";
import GuidePanel from "../components/trip/GuidePanel";
import ItineraryPanel from "../components/trip/ItineraryPanel";
import StaysPanel from "../components/trip/StaysPanel";
import WeatherPanel, { WeatherIcon } from "../components/trip/WeatherPanel";
import { useAuth } from "../context/AuthContext";
import { usePlanner } from "../context/PlannerContext";
import useFavorites from "../hooks/useFavorites";
import { errorMessage } from "../services/api";
import { authService } from "../services/authService";
import { travelService } from "../services/travelService";
import { money, titleCase } from "../utils/formatters";
import { prefsFromQuery } from "../utils/prefs";

const TABS = [
  ["itinerary", "Itinerary"],
  ["stays", "Stays and gems"],
  ["budget", "Budget"],
  ["guide", "Ask the guide"],
  ["weather", "Weather"]
];

export default function Trip() {
  const { destinationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthed } = useAuth();
  const { prefs: plannerPrefs } = usePlanner();
  const { favorites, toggle } = useFavorites();
  const prefs = useMemo(() => prefsFromQuery(location.search, plannerPrefs), [location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("itinerary");
  const [selectedDay, setSelectedDay] = useState(null);
  const [focusId, setFocusId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    setPlan(null);
    setError("");
    travelService
      .plan(destinationId, prefs)
      .then((data) => live && setPlan(data))
      .catch((err) => live && setError(err.response?.status === 404 ? "We don't have that destination yet." : errorMessage(err)));
    return () => {
      live = false;
    };
  }, [destinationId, prefs]);

  function focus(id) {
    setFocusId(id);
    const day = plan?.itinerary.find((d) => d.stops.some((s) => s.id === id));
    if (day && selectedDay !== null && selectedDay !== day.day) setSelectedDay(day.day);
  }

  async function save() {
    if (!isAuthed) {
      toast("Log in to save trips to your account.", "error");
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }
    setSaving(true);
    try {
      const d = plan.destination;
      await authService.saveTrip({
        destination: { id: d.id, name: d.name, state: d.state, image: d.image, region: d.region, match_score: d.match_score },
        preferences: prefs,
        itinerary: plan.itinerary.map(({ day, title }) => ({ day, title })),
        budget: plan.budget.breakdown
      });
      toast(`Saved your ${d.name} trip to My trips.`);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Link copied. Anyone with it sees this same plan.");
    } catch {
      toast("Couldn't copy automatically. Copy the address bar instead.", "error");
    }
  }

  if (error) {
    return (
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <h1 className="text-3xl font-bold">This plan didn't load</h1>
        <p className="mt-2 text-ink-soft">{error}</p>
        <Link to="/planner" className="btn-dark mt-6">Back to the planner</Link>
      </main>
    );
  }

  const d = plan?.destination;

  return (
    <main className="mx-auto grid max-w-[1440px] grid-cols-1 lg:h-[calc(100vh-4rem)] lg:grid-cols-[minmax(0,1fr)_520px]">
      <section className="relative h-[60vh] min-h-[380px] min-w-0 lg:h-full">
        <TripMap
          className="h-full"
          map={plan?.map}
          days={plan?.itinerary || []}
          selectedDay={selectedDay}
          onSelectDay={(day) => { setSelectedDay(day); setTab("itinerary"); }}
          focusId={focusId}
          onFocus={focus}
        />
      </section>

      <aside className="flex min-h-0 min-w-0 flex-col border-line bg-white lg:border-l">
        {!d ? (
          <div className="space-y-3 p-5">
            <div className="h-8 w-2/3 animate-pulse rounded-lg bg-line/60" />
            <div className="h-24 animate-pulse rounded-2xl bg-line/40" />
            <div className="h-64 animate-pulse rounded-2xl bg-line/40" />
          </div>
        ) : (
          <>
            <header className="border-b border-line p-5">
              <Link to="/planner" className="inline-flex items-center gap-1 text-sm font-bold text-peacock hover:underline">
                <ArrowLeft className="h-4 w-4" /> All matches
              </Link>
              <div className="mt-3 flex gap-4">
                <DestinationImage destination={d} compact className="hidden h-20 w-20 shrink-0 rounded-xl sm:flex" />
                <div className="min-w-0 flex-1">
                  <h1 className="text-3xl font-extrabold leading-tight">{d.name}</h1>
                  <p className="text-ink-soft">{d.state}. {d.description}</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <Stat label="Match" value={`${d.match_score}%`} />
                <Stat label="Est. cost" value={money(plan.budget.breakdown.total)} tone={plan.budget.remaining < 0 ? "bad" : "good"} icon={Wallet} />
                <Stat label="Crowds" value={d.crowd_level} icon={Users} />
                <Stat label="Now" value={`${plan.weather.temperature_c}°C`} icon={() => <WeatherIcon name={plan.weather.icon} className="h-3.5 w-3.5" />} />
              </dl>
              <p className="mt-3 flex items-center gap-2 text-sm text-ink-soft">
                <CalendarDays className="h-4 w-4" />
                {prefs.days} days from {prefs.from_city}, {prefs.group_type}, {prefs.season}, {titleCase(prefs.hotel_type)} stays
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn-primary flex-1" onClick={save} disabled={saving}>
                  <BookmarkPlus className="h-4 w-4" /> {saving ? "Saving…" : "Save trip"}
                </button>
                <button type="button" className="btn-ghost" onClick={share} aria-label="Copy link"><Link2 className="h-4 w-4" /><span className="hidden sm:inline">Copy link</span></button>
                <button type="button" className="btn-ghost px-3" onClick={() => toggle(d)} aria-pressed={favorites.includes(d.name)} aria-label="Favourite">
                  <Heart className={`h-4 w-4 ${favorites.includes(d.name) ? "fill-sindoor text-sindoor" : ""}`} />
                </button>
              </div>
            </header>

            <nav className="flex gap-1 overflow-x-auto border-b border-line px-3" role="tablist">
              {TABS.map(([key, label]) => (
                <button
                  key={key}
                  role="tab"
                  type="button"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`whitespace-nowrap border-b-[3px] px-3 py-3 font-bold ${tab === key ? "border-marigold text-ink" : "border-transparent text-ink-soft hover:text-ink"}`}
                >
                  {label}
                </button>
              ))}
            </nav>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {tab === "itinerary" && (
                <>
                  <ItineraryPanel days={plan.itinerary} selectedDay={selectedDay} onSelectDay={setSelectedDay} focusId={focusId} onFocus={focus} />
                  <details className="mt-5">
                    <summary className="cursor-pointer font-bold text-peacock">How {d.name} scored for you</summary>
                    <div className="mt-3"><ScoreBars breakdown={d.score_breakdown} /></div>
                    <p className="mt-3 text-ink-soft">{d.why_recommended}</p>
                  </details>
                </>
              )}
              {tab === "stays" && <StaysPanel hotels={plan.hotels} gems={plan.hidden_gems} onFocus={focus} focusId={focusId} destinationId={d.id} />}
              {tab === "budget" && <BudgetPanel budget={plan.budget} />}
              {tab === "guide" && <GuidePanel destination={d} fromCity={prefs.from_city} />}
              {tab === "weather" && <WeatherPanel weather={plan.weather} suggestion={d.weather_suggestion} />}
            </div>
          </>
        )}
      </aside>
    </main>
  );
}

function Stat({ label, value, icon: Icon, tone }) {
  const bg = tone === "bad" ? "bg-sindoor-soft" : tone === "good" ? "bg-leaf-soft" : "bg-paper";
  return (
    <div className={`rounded-xl p-2 ${bg}`}>
      <dt className="flex items-center justify-center gap-1 text-sm text-ink-soft">{Icon && <Icon className="h-3.5 w-3.5" />}{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
