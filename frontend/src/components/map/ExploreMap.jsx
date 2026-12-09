import { Marker, Polyline, Popup, Tooltip } from "react-leaflet";
import { money } from "../../utils/formatters";
import BaseMap, { FitBounds } from "./BaseMap";
import { dotIcon, scoreIcon } from "./markers";

/** Map of recommended destinations. Hover/selection is shared with the result list. */
export default function ExploreMap({ data, activeId, onHover, onSelect, className = "h-full", catalogue }) {
  const destinations = data?.destinations || [];
  const origin = data?.origin;
  const shown = destinations.length ? destinations : catalogue || [];
  const points = [...shown.map((d) => [d.lat, d.lng]), ...(origin ? [[origin.lat, origin.lng]] : [])];
  const key = shown.map((d) => d.id).join(",");

  return (
    <BaseMap className={className}>
      <FitBounds points={points.length ? points : null} deps={[key]} maxZoom={7} padding={60} />

      {!destinations.length &&
        catalogue?.map((d) => (
          <Marker key={d.id} position={[d.lat, d.lng]} icon={dotIcon("#136F7F")} eventHandlers={{ click: () => onSelect?.(d) }}>
            <Tooltip direction="top" offset={[0, -8]}>{d.name}</Tooltip>
          </Marker>
        ))}

      {origin && (
        <Marker position={[origin.lat, origin.lng]} icon={dotIcon("#10292E")} zIndexOffset={-100}>
          <Tooltip permanent direction="bottom" offset={[0, 10]} className="font-bold">
            From {origin.name}
          </Tooltip>
        </Marker>
      )}

      {origin &&
        destinations.map((d) => (
          <Polyline
            key={`line-${d.id}`}
            positions={[[origin.lat, origin.lng], [d.lat, d.lng]]}
            pathOptions={{ color: d.id === activeId ? "#E89B0C" : "#10292E", weight: d.id === activeId ? 3 : 1.5, opacity: d.id === activeId ? 0.95 : 0.25, dashArray: "6 8" }}
          />
        ))}

      {destinations.map((d) => (
        <Marker
          key={d.id}
          position={[d.lat, d.lng]}
          icon={scoreIcon(d.score, { active: d.id === activeId, label: d.id === activeId ? d.name : "" })}
          zIndexOffset={d.id === activeId ? 1000 : 0}
          eventHandlers={{
            mouseover: () => onHover?.(d.id),
            mouseout: () => onHover?.(null),
            click: () => onHover?.(d.id)
          }}
        >
          {d.id !== activeId && <Tooltip direction="top" offset={[0, -36]}>{d.name}</Tooltip>}
          <Popup>
            <div className="w-52">
              <p className="font-display text-base font-bold">{d.name}</p>
              <p className="text-ink-soft">{d.state}</p>
              <p className="mt-1">
                {d.score}% match, about {money(d.cost)}, {String(d.crowd).toLowerCase()} crowds
              </p>
              <button type="button" className="btn-primary btn-sm mt-2 w-full" onClick={() => onSelect?.(d)}>
                Plan this trip
              </button>
            </div>
          </Popup>
        </Marker>
      ))}
    </BaseMap>
  );
}
