import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, Snowflake, Sun } from "lucide-react";

const ICONS = { sun: Sun, "cloud-sun": CloudSun, cloud: Cloud, fog: CloudFog, rain: CloudRain, snow: Snowflake, storm: CloudLightning };

export function WeatherIcon({ name, className = "h-6 w-6" }) {
  const Icon = ICONS[name] || Cloud;
  return <Icon className={className} aria-hidden />;
}

export default function WeatherPanel({ weather, suggestion }) {
  if (!weather) return null;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <WeatherIcon name={weather.icon} className="h-12 w-12 text-marigold-deep" />
        <div>
          <p className="font-display text-4xl font-extrabold">{weather.temperature_c}°C</p>
          <p className="text-ink-soft">{weather.condition} in {weather.destination} now</p>
        </div>
      </div>
      <ul className="grid grid-cols-5 gap-2">
        {weather.forecast.map((d) => (
          <li key={d.date} className="rounded-xl bg-paper p-2 text-center">
            <p className="text-sm font-bold">{d.label}</p>
            <WeatherIcon name={d.icon} className="mx-auto my-1 h-6 w-6 text-peacock" />
            <p className="font-bold">{d.max_c}°</p>
            <p className="text-sm text-ink-soft">{d.min_c}°</p>
            {d.rain_chance != null && <p className="text-xs text-peacock">{d.rain_chance}% rain</p>}
          </li>
        ))}
      </ul>
      <p className="rounded-xl bg-marigold-soft p-3">{weather.suggestion}</p>
      {suggestion && <p className="text-ink-soft">{suggestion}</p>}
      <p className="text-sm text-ink-faint">
        {weather.source === "open-meteo" ? "Live forecast from Open-Meteo." : "Live forecast unavailable; showing a typical-conditions estimate."}
      </p>
    </div>
  );
}
