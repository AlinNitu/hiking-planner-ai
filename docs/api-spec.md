# API Specification

The FastAPI backend serves a REST API. The full interactive spec is available at:
- Swagger UI: http://localhost:8000/docs
- Redoc: http://localhost:8000/redoc
- OpenAPI JSON: http://localhost:8000/openapi.json

## Current Endpoints

### `GET /health`

Returns the service health status.

**Response**
```json
{ "status": "ok" }
```

---

### `POST /hikes/plan`

Generate trail recommendations from user preferences (deterministic filtering).

**Request**
```json
{
  "location": "Zurich, Switzerland",
  "difficulty": "Moderate",
  "duration": "4h",
  "scenery": ["Lakes", "Mountain views"]
}
```

All fields are optional. Valid `duration` values: `"2h"`, `"4h"`, `"6h"`, `"full"`.
Valid `difficulty` values: `"Easy"`, `"Moderate"`, `"Challenging"`.
Valid `scenery` values: `"Lakes"`, `"Waterfalls"`, `"Forest"`, `"Mountain views"`, `"Wildlife"`.

**Response**
```json
{
  "trails": [
    {
      "id": "lake-serene",
      "name": "Lake Serene Trail",
      "location": "Zurich, Switzerland",
      "distance": "9.8 km",
      "elevation": "720 m",
      "duration": "4 hours",
      "difficulty": "Moderate",
      "image": "/images/trail-alpine-lake.jpg",
      "description": "A stunning alpine lake...",
      "why_fits": "This trail matches because it offers moderate difficulty and fits within your 4h timeframe.",
      "safety_notes": [
        "Check weather conditions before departure.",
        "Trail sections near the lake can be slippery after rain."
      ]
    }
  ]
}
```

---

## Planned Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/hikes/{id}` | Retrieve a saved hike plan |
| GET | `/trails/search` | Search trails by location and difficulty |
