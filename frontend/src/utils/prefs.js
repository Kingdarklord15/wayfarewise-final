export const DEFAULT_PREFS = {
  from_city: "Delhi",
  budget: 15000,
  days: 3,
  interests: ["mountains", "cafes"],
  season: "winter",
  group_type: "friends",
  mood: "relaxing",
  hotel_type: "budget"
};

export const OPTIONS = {
  interests: ["mountains", "beaches", "cafes", "trek", "heritage", "food", "spiritual", "nature", "adventure", "photography", "nightlife", "lakes", "wildlife", "snow", "water sports", "shopping"],
  season: ["winter", "spring", "summer", "monsoon", "autumn"],
  group_type: ["solo", "couple", "friends", "family"],
  mood: ["relaxing", "peaceful", "adventurous", "romantic", "spiritual", "luxury", "party"],
  hotel_type: ["budget", "backpacking", "workcation", "family", "luxury"]
};

export function currentSeason() {
  const m = new Date().getMonth();
  if (m === 11 || m <= 1) return "winter";
  if (m <= 3) return "spring";
  if (m <= 5) return "summer";
  if (m <= 8) return "monsoon";
  return "autumn";
}

export function prefsToQuery(prefs) {
  const q = new URLSearchParams();
  Object.entries(prefs).forEach(([k, v]) => q.set(k, Array.isArray(v) ? v.join(",") : String(v)));
  return q.toString();
}

export function prefsFromQuery(search, base = DEFAULT_PREFS) {
  const q = new URLSearchParams(search);
  const out = { ...base };
  Object.keys(DEFAULT_PREFS).forEach((k) => {
    if (!q.has(k)) return;
    const v = q.get(k);
    if (k === "interests") out[k] = v ? v.split(",").filter(Boolean) : [];
    else if (k === "budget" || k === "days") out[k] = Number(v) || base[k];
    else out[k] = v;
  });
  return out;
}
