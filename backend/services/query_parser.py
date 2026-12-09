"""Turn a free-text travel request into structured trip preferences."""
import re

from services.data_service import known_cities
from services.recommendation_service import normalize_trip, parse_budget

INTERESTS = {
    "mountains": ["mountain", "hill", "himalaya", "hills"],
    "snow": ["snow", "ski", "skiing"],
    "trek": ["trek", "trekking", "hike", "hiking"],
    "forest": ["forest", "jungle"],
    "nature": ["nature", "greenery", "scenic"],
    "waterfalls": ["waterfall"],
    "wildlife": ["wildlife", "safari", "animals"],
    "beaches": ["beach", "sea", "island", "coast"],
    "water sports": ["scuba", "snorkel", "diving", "surf", "water sport"],
    "cafes": ["cafe", "café"],
    "coffee": ["coffee"],
    "tea": ["tea garden", "tea estate", "tea"],
    "food": ["food", "street food", "cuisine", "eat"],
    "seafood": ["seafood"],
    "nightlife": ["nightlife", "club", "pubs"],
    "party": ["party", "parties"],
    "spiritual": ["spiritual", "temple", "monastery", "ashram", "pilgrim"],
    "yoga": ["yoga", "meditation"],
    "photography": ["photo", "photography", "instagram"],
    "adventure": ["adventure", "paraglid", "bungee", "thrill"],
    "rafting": ["rafting"],
    "river": ["river"],
    "lakes": ["lake"],
    "heritage": ["heritage", "fort", "palace", "history", "historic", "ruins"],
    "culture": ["culture", "cultural", "art"],
    "shopping": ["shopping", "market", "bazaar"],
    "luxury": ["luxury", "premium", "5 star", "five star"],
    "romantic": ["romantic", "honeymoon"],
    "peaceful": ["peaceful", "quiet", "offbeat", "calm"],
    "budget": ["cheap", "budget", "backpack"],
    "road trip": ["road trip", "bike trip", "ride"],
}

MOODS = {
    "peaceful": ["peaceful", "quiet", "calm", "offbeat", "nature"],
    "relaxing": ["relax", "chill", "unwind", "slow"],
    "romantic": ["romantic", "honeymoon", "partner"],
    "luxury": ["luxury", "premium"],
    "adventurous": ["adventure", "thrill", "trek", "rafting"],
    "party": ["party", "nightlife"],
    "fun": ["fun"],
    "spiritual": ["spiritual", "temple", "pilgrim"],
}

GROUPS = {
    "family": ["family", "kids", "parents"],
    "couple": ["couple", "partner", "wife", "husband", "girlfriend", "boyfriend", "honeymoon"],
    "solo": ["solo", "alone", "myself"],
    "friends": ["friends", "group", "gang", "buddies"],
}

SEASON_WORDS = {
    "winter": ["winter", "december", "january", "february", "dec", "jan", "feb"],
    "spring": ["spring", "march", "april", "mar", "apr"],
    "summer": ["summer", "may", "june", "jun"],
    "monsoon": ["monsoon", "july", "august", "september", "jul", "aug", "sep", "rain"],
    "autumn": ["autumn", "october", "november", "oct", "nov", "diwali"],
}


def _has(text, needle):
    return re.search(rf"\b{re.escape(needle)}", text) is not None


def parse_message(message, base_preferences=None):
    trip = normalize_trip(base_preferences or {})
    text = (message or "").lower()
    if not text.strip():
        return trip

    interests = [k for k, keys in INTERESTS.items() if any(_has(text, w) for w in keys)]
    if interests:
        trip["interests"] = interests

    moods = [k for k, keys in MOODS.items() if any(_has(text, w) for w in keys)]
    if moods:
        trip["mood"] = " ".join(moods)

    for group, keys in GROUPS.items():
        if any(_has(text, w) for w in keys):
            trip["group_type"] = group
            break

    budget = re.search(r"(?:under|below|within|max|budget(?: of)?|upto|up to|less than)\s*(?:rs\.?|₹|inr)?\s*([\d,.]+\s*(?:k|lakh|l)?)", text)
    if not budget:
        budget = re.search(r"(?:rs\.?|₹|inr)\s*([\d,.]+\s*(?:k|lakh|l)?)", text) or re.search(r"\b(\d{1,3}\s*k)\b", text)
    if budget:
        trip["budget"] = parse_budget(budget.group(1))

    days = re.search(r"(\d+)\s*(?:-|to)?\s*(?:days?|nights?|d\b)", text)
    if days:
        trip["days"] = max(1, min(14, int(days.group(1))))
    elif "weekend" in text:
        trip["days"] = 2
    elif "week" in text:
        trip["days"] = 7

    for season, keys in SEASON_WORDS.items():
        if any(_has(text, w) for w in keys):
            trip["season"] = season
            break

    for city in known_cities():
        c = city.lower()
        if re.search(rf"\b(?:from|near|around|leaving)\s+{c}\b", text):
            trip["from_city"] = city
            break

    if "luxury" in interests:
        trip["hotel_type"] = "luxury"
    elif "budget" in interests or "backpack" in text:
        trip["hotel_type"] = "budget"
    elif "work" in text and ("remote" in text or "workation" in text or "workcation" in text):
        trip["hotel_type"] = "workcation"
    return trip
