from services.query_parser import parse_message
from services.recommendation_service import normalize_trip, parse_budget, recommend


def test_parse_budget_variants():
    assert parse_budget("15k") == 15000
    assert parse_budget("Rs. 12,500") == 12500
    assert parse_budget("1.5 lakh") == 150000
    assert parse_budget(None) == 15000


def test_normalize_rejects_unknown_values():
    trip = normalize_trip({"season": "hot", "group_type": "aliens", "days": "99"})
    assert trip["season"] == "winter"
    assert trip["group_type"] == "friends"
    assert trip["days"] == 14


def test_beach_request_ranks_beaches_first(tmp_cache):
    trip = normalize_trip({"interests": ["beaches"], "season": "winter", "budget": 40000, "from_city": "Mumbai"})
    top = recommend(trip, limit=3)
    assert "beaches" in top[0]["tags"]
    assert 0 <= top[0]["match_score"] <= 98
    assert set(top[0]["score_breakdown"]) == {"interests", "budget", "season", "mood", "semantic", "group", "days"}


def test_costs_depend_on_origin(tmp_cache):
    near = recommend(normalize_trip({"from_city": "Delhi", "interests": ["river"]}), limit=16)
    far = recommend(normalize_trip({"from_city": "Chennai", "interests": ["river"]}), limit=16)
    rk = lambda rs: next(r for r in rs if r["id"] == "rishikesh")["estimated_cost"]["travel"]
    assert rk(far) > rk(near)


def test_chat_parser_extracts_structure():
    trip = parse_message("Peaceful beach trip for a couple under 25k in December from Bangalore, 4 days")
    assert trip["budget"] == 25000
    assert trip["days"] == 4
    assert trip["group_type"] == "couple"
    assert trip["season"] == "winter"
    assert trip["from_city"] == "Bangalore"
    assert "beaches" in trip["interests"]
