def test_health(client):
    body = client.get("/api/health").get_json()
    assert body["status"] == "ok" and body["llm"] == "fallback"


def test_recommendations_endpoint(client):
    res = client.post("/api/travel/recommendations", json={"interests": "mountains, cafes", "budget": "15k"})
    body = res.get_json()
    assert res.status_code == 200
    assert len(body["recommendations"]) == 6
    assert body["map"]["origin"]["name"] == "Delhi"
    scores = [r["match_score"] for r in body["recommendations"]]
    assert scores == sorted(scores, reverse=True)


def test_plan_uses_the_requested_destination(client):
    body = client.post("/api/travel/plan/hampi", json={"days": 2}).get_json()
    assert body["destination"]["id"] == "hampi"
    assert len(body["itinerary"]) == 2
    stop_ids = {s["id"] for d in body["itinerary"] for s in d["stops"]}
    assert all(i.startswith("hampi-") for i in stop_ids)
    assert body["map"]["routes"][0]["path"]
    assert body["weather"]["source"] == "estimate"


def test_high_altitude_trip_starts_with_rest(client):
    body = client.post("/api/travel/plan/leh", json={"days": 5}).get_json()
    assert "acclimatise" in body["itinerary"][0]["title"].lower()


def test_unknown_destination_404(client):
    assert client.post("/api/travel/plan/atlantis", json={}).status_code == 404


def test_chat_returns_sources(client):
    body = client.post("/api/travel/chat", json={"message": "best time to visit Munnar?"}).get_json()
    assert body["sources"]
    assert all(s["destination"] in {"munnar", "general"} for s in body["sources"])


def test_chat_stream_emits_events(client):
    res = client.post("/api/travel/chat/stream", json={"message": "cheap mountain trip"})
    text = res.get_data(as_text=True)
    assert "event: meta" in text and "event: delta" in text and "event: done" in text


def test_rag_ask_and_reindex_guard(client):
    assert client.post("/api/rag/ask", json={"question": "permits", "destination_id": "leh"}).status_code == 200
    assert client.post("/api/rag/reindex").status_code == 403
    assert client.post("/api/rag/reindex", headers={"X-Admin-Token": "admin-test"}).status_code == 200


def test_signup_validation(client):
    res = client.post("/api/auth/signup", json={"name": "", "email": "nope", "password": "123"})
    assert res.status_code == 400
    assert set(res.get_json()["errors"]) == {"name", "email", "password"}


def test_auth_trip_lifecycle(client, auth_header):
    assert client.get("/api/user/dashboard").status_code == 401
    saved = client.post("/api/user/trips", json={"destination": {"id": "goa", "name": "Goa"}}, headers=auth_header)
    assert saved.status_code == 201
    trip_id = saved.get_json()["saved_trip"]["id"]
    client.post("/api/user/favorite", json={"destination": "Goa"}, headers=auth_header)
    client.post("/api/user/favorite", json={"destination": "Goa"}, headers=auth_header)
    dash = client.get("/api/user/dashboard", headers=auth_header).get_json()
    assert dash["stats"] == {"saved_trips": 1, "recent_searches": 0, "favorites": 1}
    assert client.delete(f"/api/user/trips/{trip_id}", headers=auth_header).status_code == 200
    assert client.delete(f"/api/user/trips/{trip_id}", headers=auth_header).status_code == 404


def test_login_wrong_password(client, auth_header):
    res = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "wrong-password"})
    assert res.status_code == 401


def test_rate_limit(client, monkeypatch):
    from config.settings import Config

    monkeypatch.setattr(Config, "RATE_LIMIT_PER_MIN", 3)
    codes = [client.post("/api/travel/recommendations", json={}).status_code for _ in range(5)]
    assert codes[-1] == 429
