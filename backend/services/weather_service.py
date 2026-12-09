"""Live 5-day forecast from Open-Meteo (free, no key) with a deterministic offline fallback."""
import hashlib
import json
import logging
import time
import urllib.request
from datetime import date, timedelta

from config.settings import Config

log = logging.getLogger(__name__)
_cache = {}
TTL = 30 * 60

WMO = {
    0: ("Clear", "sun"), 1: ("Mostly clear", "sun"), 2: ("Partly cloudy", "cloud-sun"), 3: ("Overcast", "cloud"),
    45: ("Fog", "fog"), 48: ("Fog", "fog"), 51: ("Light drizzle", "rain"), 53: ("Drizzle", "rain"),
    55: ("Heavy drizzle", "rain"), 61: ("Light rain", "rain"), 63: ("Rain", "rain"), 65: ("Heavy rain", "rain"),
    71: ("Light snow", "snow"), 73: ("Snow", "snow"), 75: ("Heavy snow", "snow"), 77: ("Snow grains", "snow"),
    80: ("Showers", "rain"), 81: ("Showers", "rain"), 82: ("Violent showers", "rain"),
    85: ("Snow showers", "snow"), 86: ("Snow showers", "snow"), 95: ("Thunderstorm", "storm"),
    96: ("Thunderstorm, hail", "storm"), 99: ("Thunderstorm, hail", "storm"),
}


def _advice(days):
    if not days:
        return "Check the forecast closer to your trip."
    rainy = sum(1 for d in days if d["icon"] in {"rain", "storm"})
    snowy = sum(1 for d in days if d["icon"] == "snow")
    coldest = min(d["min_c"] for d in days)
    hottest = max(d["max_c"] for d in days)
    if snowy:
        return "Snow is forecast — pack warm layers and check road status before mountain drives."
    if rainy >= 2:
        return "Several wet days ahead — plan indoor backups and carry a rain jacket."
    if coldest <= 3:
        return f"Nights drop to {coldest}°C — bring a proper jacket."
    if hottest >= 35:
        return f"Highs reach {hottest}°C — do outdoor sights before 11am."
    return "Settled weather — good for outdoor plans; start early for the best light."


def _live(d):
    url = (
        "https://api.open-meteo.com/v1/forecast?"
        f"latitude={d['lat']}&longitude={d['lng']}"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
        "&current=temperature_2m,weather_code&timezone=auto&forecast_days=5"
    )
    with urllib.request.urlopen(url, timeout=4) as resp:  # noqa: S310 - fixed https host
        data = json.loads(resp.read())
    daily = data["daily"]
    days = []
    for i, day in enumerate(daily["time"]):
        label, icon = WMO.get(daily["weather_code"][i], ("Mixed", "cloud"))
        days.append({
            "date": day,
            "label": "Today" if i == 0 else date.fromisoformat(day).strftime("%a"),
            "condition": label,
            "icon": icon,
            "max_c": round(daily["temperature_2m_max"][i]),
            "min_c": round(daily["temperature_2m_min"][i]),
            "rain_chance": daily.get("precipitation_probability_max", [None] * 5)[i],
        })
    current = data.get("current", {})
    cur_label, cur_icon = WMO.get(current.get("weather_code"), (days[0]["condition"], days[0]["icon"]))
    return {
        "temperature_c": round(current.get("temperature_2m", days[0]["max_c"])),
        "condition": cur_label,
        "icon": cur_icon,
        "forecast": days,
        "source": "open-meteo",
    }


def _estimate(d):
    seed = int(hashlib.sha1(d["id"].encode()).hexdigest(), 16)
    base = 30 - d.get("altitude_m", 500) / 180
    days = []
    for i in range(5):
        hi = round(base + (seed >> i) % 5)
        days.append({
            "date": (date.today() + timedelta(days=i)).isoformat(),
            "label": "Today" if i == 0 else (date.today() + timedelta(days=i)).strftime("%a"),
            "condition": ["Clear", "Partly cloudy", "Mostly clear"][(seed >> i) % 3],
            "icon": ["sun", "cloud-sun", "sun"][(seed >> i) % 3],
            "max_c": hi,
            "min_c": hi - 9,
            "rain_chance": None,
        })
    return {"temperature_c": days[0]["max_c"] - 3, "condition": days[0]["condition"], "icon": days[0]["icon"],
            "forecast": days, "source": "estimate"}


def weather_for(d):
    cached = _cache.get(d["id"])
    if cached and time.time() - cached[0] < TTL:
        return cached[1]
    result = None
    if Config.LIVE_WEATHER:
        try:
            result = _live(d)
        except Exception as exc:  # noqa: BLE001
            log.info("Live weather unavailable for %s: %s", d["id"], exc)
    if result is None:
        result = _estimate(d)
    result["destination"] = d["name"]
    result["suggestion"] = _advice(result["forecast"])
    _cache[d["id"]] = (time.time(), result)
    return result
