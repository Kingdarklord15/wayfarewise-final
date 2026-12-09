import { Crosshair, Route, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Marker, Polyline, Popup, Tooltip, useMap } from "react-leaflet";
import { hours, money } from "../../utils/formatters";
import BaseMap, { FitBounds } from "./BaseMap";
import { TYPE_STYLE, dotIcon, poiIcon } from "./markers";

const LAYERS = ["attraction", "gem", "food", "hotel"];

function FlyTo({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [target, map]);
  return null;
}

/**
 * Interactive trip map.
 * - selectedDay: null shows every day's route; a number highlights one day with numbered stops.
 * - focusId / onFocus: shared with the itinerary list so clicking either side syncs both.
 */
export default function TripMap({ map, days = [], selectedDay, onSelectDay, focusId, onFocus, className = "h-full" }) {
  const [layers, setLayers] = useState(() => new Set(["attraction", "gem", "food", "hotel"]));
  const [showOrigin, setShowOrigin] = useState(false);
  const [fitKey, setFitKey] = useState(0);
  const [panelOpen, setPanelOpen] = useState(() => typeof window === "undefined" || window.innerWidth >= 1024);
  const markerRefs = useRef({});

  const pois = useMemo(() => [...(map?.pois || []), ...(map?.hotels || [])], [map]);
  const dayStops = useMemo(() => {
    const out = {};
    days.forEach((d) => d.stops.forEach((s, i) => {
      out[s.id] = out[s.id] || { day: d.day, order: i + 1, color: d.color };
    }));
    return out;
  }, [days]);

  const focused = pois.find((p) => p.id === focusId) || null;
  useEffect(() => {
    if (focusId) markerRefs.current[focusId]?.openPopup();
  }, [focusId]);

  const activeDay = days.find((d) => d.day === selectedDay);
  const visiblePois = pois.filter((p) => {
    if (activeDay) return activeDay.stops.some((s) => s.id === p.id) || (p.type === "hotel" && layers.has("hotel"));
    return layers.has(p.type);
  });

  const boundsPoints = activeDay
    ? activeDay.stops.map((s) => [s.lat, s.lng])
    : [...pois.filter((p) => p.type !== "hotel").map((p) => [p.lat, p.lng]), ...(showOrigin && map?.origin ? [[map.origin.lat, map.origin.lng]] : [])];

  function toggle(layer) {
    setLayers((prev) => {
      const next = new Set(prev);
      next.has(layer) ? next.delete(layer) : next.add(layer);
      return next;
    });
  }

  const overlay = (
    <>
      <div className="absolute left-3 top-3 z-[500] flex max-w-[calc(100%-150px)] flex-wrap gap-1.5 sm:max-w-[calc(100%-330px)]">
        <button
          type="button"
          onClick={() => onSelectDay?.(null)}
          className={`rounded-full border px-3 py-1 text-sm font-bold shadow-card ${selectedDay == null ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}
        >
          All days
        </button>
        {days.map((d) => (
          <button
            key={d.day}
            type="button"
            onClick={() => onSelectDay?.(d.day)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold shadow-card ${selectedDay === d.day ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
            Day {d.day}
          </button>
        ))}
      </div>

      {!panelOpen && (
        <button type="button" onClick={() => setPanelOpen(true)} className="btn-ghost btn-sm absolute bottom-6 left-3 z-[500] shadow-card">
          <SlidersHorizontal className="h-4 w-4" /> Map options
        </button>
      )}
      {panelOpen && (
      <div className="absolute bottom-6 left-3 z-[500] w-60 rounded-2xl border border-line bg-white/95 p-3 shadow-card backdrop-blur">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-bold text-ink-soft">Show on map</p>
          <button type="button" onClick={() => setPanelOpen(false)} aria-label="Hide map options" className="rounded p-0.5 hover:bg-paper"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {LAYERS.map((layer) => (
            <label key={layer} className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm ${activeDay && layer !== "hotel" ? "opacity-40" : ""}`}>
              <input type="checkbox" className="accent-peacock" checked={layers.has(layer)} onChange={() => toggle(layer)} disabled={Boolean(activeDay) && layer !== "hotel"} />
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: TYPE_STYLE[layer].color }} />
              {TYPE_STYLE[layer].label}
            </label>
          ))}
        </div>
        <div className="mt-2 flex flex-col gap-1.5 border-t border-line pt-2">
          <button type="button" className="btn-ghost btn-sm justify-start px-2" onClick={() => setFitKey((k) => k + 1)}>
            <Crosshair className="h-3.5 w-3.5" /> Recenter map
          </button>
          {map?.origin && (
            <button
              type="button"
              aria-pressed={showOrigin}
              className={`btn-sm justify-start px-2 ${showOrigin ? "btn-dark" : "btn-ghost"}`}
              onClick={() => { setShowOrigin((s) => !s); setFitKey((k) => k + 1); }}
            >
              <Route className="h-3.5 w-3.5" /> {showOrigin ? "Hide" : "Show"} route from {map.origin.name}
            </button>
          )}
        </div>
      </div>
      )}
    </>
  );

  if (!map) return <div className={`animate-pulse bg-line/40 ${className}`} />;

  return (
    <BaseMap className={className} center={[map.center.lat, map.center.lng]} zoom={12} overlay={overlay}>
      <FitBounds points={boundsPoints} deps={[selectedDay, fitKey, map.destination.id]} maxZoom={14} padding={70} />
      <FlyTo target={focused} />

      {showOrigin && map.origin && (
        <>
          <Polyline positions={[[map.origin.lat, map.origin.lng], [map.center.lat, map.center.lng]]} pathOptions={{ color: "#10292E", weight: 2, dashArray: "8 8", opacity: 0.7 }} />
          <Marker position={[map.origin.lat, map.origin.lng]} icon={dotIcon("#4D6468")}>
            <Tooltip permanent direction="bottom" offset={[0, 10]}>{map.origin.name}</Tooltip>
          </Marker>
        </>
      )}

      {days.map((d) => {
        const dim = activeDay && activeDay.day !== d.day;
        if (dim || d.stops.length < 2) return null;
        return (
          <Polyline
            key={`route-${d.day}`}
            positions={d.stops.map((s) => [s.lat, s.lng])}
            pathOptions={{ color: d.color, weight: activeDay ? 5 : 3.5, opacity: 0.9, lineCap: "round", lineJoin: "round" }}
            eventHandlers={{ click: () => onSelectDay?.(d.day) }}
          >
            <Tooltip sticky>Day {d.day}: {d.title} ({d.distance_km} km between stops)</Tooltip>
          </Polyline>
        );
      })}

      {visiblePois.map((p) => {
        const stop = dayStops[p.id];
        const numbered = activeDay && stop && stop.day === activeDay.day;
        const order = numbered ? activeDay.stops.findIndex((s) => s.id === p.id) + 1 : null;
        return (
          <Marker
            key={p.id}
            ref={(el) => { if (el) markerRefs.current[p.id] = el; }}
            position={[p.lat, p.lng]}
            icon={poiIcon(p.type, { active: p.id === focusId, number: order, color: numbered ? activeDay.color : null })}
            zIndexOffset={p.id === focusId ? 1000 : numbered ? 500 : 0}
            eventHandlers={{ click: () => onFocus?.(p.id) }}
          >
            <Tooltip direction="top" offset={[0, -30]}>{p.name}</Tooltip>
            <Popup>
              <div className="w-56">
                <p className="font-display text-base font-bold">{p.name}</p>
                {p.type === "hotel" ? (
                  <p className="text-ink-soft">{money(p.price)} a night, rated {p.rating}, {p.style} stay</p>
                ) : (
                  <>
                    <p className="mt-0.5">{p.blurb}</p>
                    <p className="mt-1 text-ink-soft">
                      {[hours(p.duration_min), p.entry_cost ? `entry about ${money(p.entry_cost)}` : "free entry"].filter(Boolean).join(", ")}
                    </p>
                  </>
                )}
                {stop && <p className="mt-1 font-bold" style={{ color: stop.color }}>On day {stop.day}</p>}
                <a
                  className="mt-1 inline-block font-bold text-peacock underline"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Directions in Google Maps
                </a>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </BaseMap>
  );
}
