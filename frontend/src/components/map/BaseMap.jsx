import "leaflet/dist/leaflet.css";
import { Layers, Maximize2, Minimize2 } from "lucide-react";
import { useEffect, useState } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";

// Tile sources work without API keys. Override any of them with VITE_TILES_* env vars
// (e.g. a MapTiler or Stadia URL with your key) for heavier production traffic.
const env = import.meta.env;
const STYLES = {
  streets: {
    label: "Streets",
    url: env.VITE_TILES_STREETS || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  },
  dark: {
    label: "Night",
    url: env.VITE_TILES_DARK || "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
  },
  satellite: {
    label: "Satellite",
    url: env.VITE_TILES_SATELLITE || "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri, Maxar, Earthstar Geographics"
  }
};

function Resize({ trigger }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 80);
    return () => clearTimeout(t);
  }, [trigger, map]);
  return null;
}

export default function BaseMap({ center = [22.5, 79], zoom = 5, className = "", children, overlay }) {
  const [style, setStyle] = useState(() => localStorage.getItem("ww_map_style") || "streets");
  const [full, setFull] = useState(false);
  const tiles = STYLES[style] || STYLES.streets;

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full]);

  function pick(next) {
    setStyle(next);
    try {
      localStorage.setItem("ww_map_style", next);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className={full ? "fixed inset-0 z-[70] bg-white" : `relative overflow-hidden ${className}`}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="h-full w-full" zoomControl={false} attributionControl>
        <TileLayer key={style} url={tiles.url} attribution={tiles.attribution} maxZoom={18} />
        <Resize trigger={full} />
        <ZoomButtons />
        {children}
      </MapContainer>

      <div className="pointer-events-none absolute right-3 top-3 z-[500] flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-line bg-white/95 p-1 shadow-card backdrop-blur">
          <Layers className="ml-1.5 hidden h-4 w-4 text-ink-soft sm:block" aria-hidden />
          {Object.entries(STYLES).map(([key, s]) => (
            <button
              key={key}
              type="button"
              onClick={() => pick(key)}
              aria-pressed={style === key}
              className={`hidden rounded-lg px-2.5 py-1 text-sm font-bold sm:block ${style === key ? "bg-ink text-white" : "text-ink-soft hover:text-ink"}`}
            >
              {s.label}
            </button>
          ))}
          {/* Small screens: one button that cycles through styles */}
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-bold sm:hidden"
            onClick={() => { const keys = Object.keys(STYLES); pick(keys[(keys.indexOf(style) + 1) % keys.length]); }}
            aria-label={`Map style: ${tiles.label}. Tap to change.`}
          >
            <Layers className="h-4 w-4" /> {tiles.label}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setFull((f) => !f)}
          className="pointer-events-auto grid h-9 w-9 place-items-center rounded-xl border border-line bg-white/95 text-ink shadow-card"
          aria-label={full ? "Exit full screen" : "Full screen map"}
          title={full ? "Exit full screen (Esc)" : "Full screen"}
        >
          {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
      {overlay}
    </div>
  );
}

function ZoomButtons() {
  const map = useMap();
  return (
    <div className="absolute bottom-6 right-3 z-[500] flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card">
      <button type="button" className="h-9 w-9 text-lg font-bold hover:bg-paper" onClick={() => map.zoomIn()} aria-label="Zoom in">+</button>
      <button type="button" className="h-9 w-9 border-t border-line text-lg font-bold hover:bg-paper" onClick={() => map.zoomOut()} aria-label="Zoom out">−</button>
    </div>
  );
}

export function FitBounds({ points, padding = 48, maxZoom = 13, deps = [] }) {
  const map = useMap();
  useEffect(() => {
    const valid = (points || []).filter((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!valid.length) return undefined;
    // Wait a frame so the container has its final size before computing the zoom.
    const t = setTimeout(() => {
      map.invalidateSize();
      if (valid.length === 1) map.flyTo(valid[0], Math.min(maxZoom, 11), { duration: 0.6 });
      else map.flyToBounds(valid, { padding: [padding, padding], maxZoom, duration: 0.6 });
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return null;
}
