import { Heart, History, Map, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DestinationImage } from "../components/ResultCard";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { usePlanner } from "../context/PlannerContext";
import { errorMessage } from "../services/api";
import { authService } from "../services/authService";
import { money, timeAgo, titleCase } from "../utils/formatters";
import { prefsToQuery } from "../utils/prefs";

export default function Dashboard() {
  const { user } = useAuth();
  const { setPrefs } = usePlanner();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    authService.dashboard().then(setData).catch((err) => setError(errorMessage(err)));
  }, []);

  async function removeTrip(id) {
    const prev = data;
    setData({ ...data, saved_trips: data.saved_trips.filter((t) => t.id !== id) });
    try {
      await authService.deleteTrip(id);
      toast("Trip deleted.");
    } catch (err) {
      setData(prev);
      toast(errorMessage(err), "error");
    }
  }

  async function removeFavorite(name) {
    setData({ ...data, favorites: data.favorites.filter((f) => f !== name) });
    await authService.unfavorite(name).catch(() => {});
  }

  function rerun(query) {
    setPrefs((p) => ({ ...p, ...query }));
    navigate("/planner");
  }

  return (
    <main className="mx-auto max-w-[1100px] px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold">My trips</h1>
          <p className="mt-1 text-ink-soft">Welcome back, {user?.name?.split(" ")[0]}.</p>
        </div>
        <Link to="/planner" className="btn-primary">Plan a new trip</Link>
      </div>

      {error && <p className="mt-6 rounded-xl bg-sindoor-soft p-4 text-sindoor">{error}</p>}

      {!data && !error ? (
        <div className="mt-8 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-line/50" />)}</div>
      ) : data && (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_300px]">
          <section>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Map className="h-5 w-5" /> Saved plans</h2>
            {data.saved_trips.length ? (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {data.saved_trips.map(({ id, trip, created_at: at }) => {
                  const d = trip.destination || {};
                  const p = trip.preferences || {};
                  return (
                    <li key={id} className="panel overflow-hidden shadow-card">
                      <DestinationImage destination={d} className="h-28 w-full" />
                      <div className="p-4">
                        <h3 className="text-lg font-bold">{d.name || "Saved trip"}</h3>
                        <p className="text-sm text-ink-soft">
                          {p.days} days from {p.from_city}, {p.season}. Saved {timeAgo(at)}.
                        </p>
                        {trip.budget?.total && <p className="mt-1 font-bold">About {money(trip.budget.total)} per traveller</p>}
                        <div className="mt-3 flex gap-2">
                          <Link to={`/trip/${d.id}?${prefsToQuery(p)}`} className="btn-dark btn-sm flex-1">Open plan</Link>
                          <button type="button" className="btn-ghost btn-sm" onClick={() => removeTrip(id)} aria-label={`Delete ${d.name} trip`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-line p-8 text-center">
                <p className="font-bold">No saved plans yet</p>
                <p className="mt-1 text-ink-soft">Open any match in the planner and press Save trip.</p>
              </div>
            )}
          </section>

          <aside className="space-y-8">
            <section>
              <h2 className="flex items-center gap-2 text-xl font-bold"><Heart className="h-5 w-5" /> Favourites</h2>
              {data.favorites.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {data.favorites.map((f) => (
                    <li key={f} className="chip-off pr-1.5">
                      {f}
                      <button type="button" onClick={() => removeFavorite(f)} className="ml-1 rounded-full px-1.5 hover:bg-paper" aria-label={`Remove ${f}`}>×</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-ink-soft">Tap the heart on a destination to keep it here.</p>
              )}
            </section>
            <section>
              <h2 className="flex items-center gap-2 text-xl font-bold"><History className="h-5 w-5" /> Recent searches</h2>
              {data.recent_searches.length ? (
                <ul className="mt-3 space-y-2">
                  {data.recent_searches.map((s, i) => (
                    <li key={i}>
                      <button type="button" onClick={() => rerun(s.query)} className="w-full rounded-xl border border-line bg-white p-3 text-left hover:border-peacock">
                        <span className="block font-bold">{s.query.days} days from {s.query.from_city}</span>
                        <span className="text-sm text-ink-soft">
                          {(s.query.interests || []).map(titleCase).join(", ") || "Any interests"}, {money(s.query.budget)}, {timeAgo(s.created_at)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-ink-soft">Searches you run while logged in show up here.</p>
              )}
            </section>
          </aside>
        </div>
      )}
    </main>
  );
}
