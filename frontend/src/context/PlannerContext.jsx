import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { DEFAULT_PREFS, currentSeason } from "../utils/prefs";

const PlannerContext = createContext(null);
const KEY = "ww_planner";

function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved) return saved;
  } catch {
    /* ignore */
  }
  return { prefs: { ...DEFAULT_PREFS, season: currentSeason() }, results: [], map: null, chat: [] };
}

export function PlannerProvider({ children }) {
  const [state, setState] = useState(load);

  const update = useCallback((patch) => {
    setState((prev) => {
      const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage may be unavailable */
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      setPrefs: (p) => update((prev) => ({ prefs: typeof p === "function" ? p(prev.prefs) : p })),
      setResults: (results, map) => update({ results, map }),
      setChat: (c) => update((prev) => ({ chat: typeof c === "function" ? c(prev.chat) : c }))
    }),
    [state, update]
  );
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export const usePlanner = () => useContext(PlannerContext);
