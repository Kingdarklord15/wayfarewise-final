# WayfareWise

WayfareWise plans trips across India around your budget, season, mood and company. It ranks destinations with an explainable scoring model, builds a day-by-day itinerary on an interactive map, and answers travel questions with **retrieval-augmented generation (RAG)** over a curated guide corpus, citing the guide section every answer comes from.

It runs fully offline-capable: without an OpenAI key the chat still works (extractive, cited answers), embeddings fall back to a local vectorizer, weather falls back to estimates, and the database falls back to memory.

## What's inside

| Area | Highlights |
|---|---|
| **Recommendations** | 7 weighted signals (interests, budget, season, mood, semantic vibe, group, trip length) with a per-factor breakdown shown in the UI. Costs are computed from the real distance between your city and the destination, your hotel style and trip length. |
| **RAG** | Markdown knowledge base → heading-aware chunking → **hybrid retrieval (BM25 + dense vectors, fused with reciprocal rank fusion)** → grounded generation with `[n]` citations. Destination-scoped search, query expansion for travel intents, on-disk embedding cache. |
| **Itineraries** | Real coordinates for every sight, gem, food stop and stay. Stops are grouped by proximity and time budget per day; arrival/departure days are lighter; high-altitude trips (Leh) start with an acclimatisation day. Narrated by the LLM when available, grounded in the guides. |
| **Interactive maps** | Leaflet with Streets / Night / Satellite styles (no API key needed), full-screen mode, score pins synced with the result list, colour-coded day routes, numbered stops, layer toggles (sights, gems, food, stays), route from your home city, click-to-focus in both directions, Google Maps directions per stop. |
| **Live weather** | 5-day forecast from Open-Meteo (free, no key) with travel advice; cached 30 min. |
| **Accounts** | JWT with expiry, hashed passwords, saved trips (open / delete), favourites, recent searches. Shareable trip links (`/trip/goa?days=4&…`). |
| **Production** | Rate limiting, validation with field errors, structured error handling, health endpoint, Docker + Compose, GitHub Actions CI, 23 backend tests. |

## Architecture

```mermaid
flowchart LR
  UI[React + Vite\nLeaflet maps] -->|REST + SSE| API[Flask API]
  API --> REC[Recommender\nweighted + semantic]
  API --> IT[Itinerary builder]
  API --> RAG[RAG pipeline]
  RAG --> IDX[(Hybrid index\nBM25 + vectors)]
  IDX --> KB[/knowledge/*.md/]
  RAG --> LLM[OpenAI Responses API\noptional]
  REC --> EMB[Embeddings\nOpenAI / MiniLM / hashing]
  IDX --> EMB
  API --> W[Open-Meteo weather]
  API --> DB[(MongoDB\nor in-memory)]
```

### How a chat message flows

1. **Parse**: `query_parser.py` extracts budget ("under 25k"), days, season ("December" → winter), group, interests and origin city.
2. **Recommend**: top 3 destinations for that trip.
3. **Retrieve**: hybrid search over the guides, scoped to destinations named in the message (or to the recommended ones) plus general guides.
4. **Generate**: the LLM answers only from the numbered sources and cites them. Without a key, the most relevant sentences are extracted and cited instead.
5. **Stream**: Server-Sent Events send recommendations and sources first, then the answer token by token. The UI renders `[n]` as buttons that reveal the source passage.

## Run it locally

### Backend (Windows PowerShell)

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env      # then edit values (OPENAI_API_KEY is optional)
python app.py               # http://127.0.0.1:5000/api/health
```

Optional, better offline embeddings (~500 MB): `pip install -r requirements-ml.txt`.

### Frontend

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev                 # http://localhost:5173
```

### Or everything with Docker

```bash
docker compose up --build   # http://localhost:8080  (includes MongoDB)
```

### Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest -q
```

## Adding knowledge (RAG)

Drop a markdown file into `backend/knowledge/` with front matter:

```markdown
---
title: Shimla travel guide
destination: shimla        # or "general" for cross-destination guides
---
# Shimla travel guide
## Getting there
...
```

Each `##` section becomes one or more chunks. Restart the backend, or call `POST /api/rag/reindex` with the `X-Admin-Token` header. The index is cached in `backend/.cache/` and rebuilt automatically when files or the embedding backend change.

To add a destination to the recommender and map, add an entry to `backend/data/destinations.json` (coordinates, tags, POIs, hotels). The `image` field accepts a photo URL; without one the UI draws a region-tinted tile.

## Environment variables

Backend (`backend/.env`):

| Variable | Default | Purpose |
|---|---|---|
| `SECRET_KEY`, `JWT_SECRET` | dev values | **Set long random values in production** |
| `JWT_EXPIRES_DAYS` | 7 | Session length |
| `MONGO_URI` | `mongodb://localhost:27017/wayfarewise` | Database |
| `REQUIRE_DB` | false | Refuse to start without MongoDB instead of using memory |
| `OPENAI_API_KEY` | empty | Enables LLM answers, itinerary narration and OpenAI embeddings |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Chat model |
| `EMBEDDING_BACKEND` | auto | `openai`, `sentence-transformers`, `hashing` or `auto` |
| `RAG_TOP_K` | 5 | Sources per answer |
| `ADMIN_TOKEN` | empty | Required for `POST /api/rag/reindex` |
| `LIVE_WEATHER` | true | Use Open-Meteo |
| `RATE_LIMIT_PER_MIN` | 60 | Per IP per route |
| `CORS_ORIGINS` | localhost:5173 | Comma-separated |

Frontend (`frontend/.env`): `VITE_API_URL`, and optional `VITE_TILES_STREETS` / `VITE_TILES_DARK` / `VITE_TILES_SATELLITE` to use your own tile provider (e.g. MapTiler) for heavy production traffic.

## API

```text
GET  /api/health
POST /api/auth/signup | /api/auth/login
GET  /api/travel/destinations           catalogue + known cities
POST /api/travel/recommendations        ranked matches + overview map
POST /api/travel/plan/:destinationId    itinerary, stays, gems, budget, weather, trip map
POST /api/travel/chat                   recommendations + cited RAG answer
POST /api/travel/chat/stream            same, as Server-Sent Events
POST /api/rag/ask                       { question, destination_id? }
POST /api/rag/search                    raw retrieval results
GET  /api/rag/stats
POST /api/rag/reindex                   admin
GET  /api/user/dashboard                auth
POST /api/user/trips   DELETE /api/user/trips/:id
POST /api/user/favorite   DELETE /api/user/favorite/:name
```

## Deploying

- **Backend** (Render, Railway, Fly): use the Dockerfile, or `gunicorn app:app --workers 2 --threads 8 --timeout 120`. Set `MONGO_URI` (MongoDB Atlas), `JWT_SECRET`, `SECRET_KEY`, `REQUIRE_DB=true`, `CORS_ORIGINS`.
- **Frontend** (Vercel/Netlify): `npm run build`, set `VITE_API_URL=https://your-api/api`. `vercel.json` handles client-side routes.

## Data notes

Hotel names, prices and costs are illustrative planning estimates; the guides are a curated starter corpus. Always check current prices, permits and road conditions before booking.
