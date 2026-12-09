import L from "leaflet";

export const TYPE_STYLE = {
  destination: { color: "#10292E", label: "Destination" },
  attraction: { color: "#136F7F", label: "Sights" },
  gem: { color: "#2F8A4E", label: "Gems" },
  food: { color: "#C2413A", label: "Food" },
  hotel: { color: "#6B4FA3", label: "Stays" },
  origin: { color: "#4D6468", label: "Start" }
};

const GLYPH = {
  attraction: '<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9z"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8h2V3H9v6H8V3zM15 3c-1.7 0-3 2-3 5 0 2 1 3.5 2 4v9h2V3z"/>',
  hotel: '<path d="M3 20V6h2v8h6V9h7a3 3 0 0 1 3 3v8h-2v-3H5v3z"/><circle cx="8" cy="11" r="2"/>',
  origin: '<circle cx="12" cy="12" r="5"/>'
};

function svgGlyph(type) {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff">${GLYPH[type] || GLYPH.attraction}</svg>`;
}

export function poiIcon(type, { active = false, number = null, color = null } = {}) {
  const c = color || TYPE_STYLE[type]?.color || "#136F7F";
  const inner = number !== null
    ? `<span style="font:700 13px 'Atkinson Hyperlegible',sans-serif;color:#fff">${number}</span>`
    : svgGlyph(type);
  const size = number !== null ? 30 : 28;
  return L.divIcon({
    className: `ww-pin${active ? " is-active" : ""}`,
    iconSize: [size, size + 8],
    iconAnchor: [size / 2, size + 6],
    popupAnchor: [0, -size],
    html: `<div style="display:flex;flex-direction:column;align-items:center">
      <div style="width:${size}px;height:${size}px;border-radius:50%;background:${c};display:grid;place-items:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(16,41,46,.35)">${inner}</div>
      <div style="width:2px;height:7px;background:${c}"></div></div>`
  });
}

export function scoreIcon(score, { active = false, label = "" } = {}) {
  const width = label ? 60 + label.length * 8 : 52;
  const bg = score >= 85 ? "#10292E" : score >= 70 ? "#136F7F" : "#7D9195";
  return L.divIcon({
    className: `ww-pin${active ? " is-active" : ""}`,
    iconSize: [width, 44],
    iconAnchor: [width / 2, 42],
    popupAnchor: [0, -38],
    html: `<div style="display:flex;flex-direction:column;align-items:center">
      <div style="display:flex;align-items:center;gap:6px;background:${active ? "#E89B0C" : bg};color:${active ? "#10292E" : "#fff"};padding:4px ${label ? 10 : 4}px 4px 4px;border-radius:999px;border:2px solid #fff;box-shadow:0 4px 14px rgba(16,41,46,.3);white-space:nowrap;font:700 13px 'Atkinson Hyperlegible',sans-serif">
        <span style="background:#fff;color:#10292E;border-radius:999px;padding:1px 6px;font-size:12px">${score}%</span>${label}</div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${active ? "#E89B0C" : bg}"></div></div>`
  });
}

export function dotIcon(color = "#10292E") {
  return L.divIcon({
    className: "ww-pin",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(16,41,46,.35)"></div>`
  });
}
