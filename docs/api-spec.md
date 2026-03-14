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

## Planned Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/hikes/plan` | Generate an AI hiking plan from user input |
| GET | `/hikes/{id}` | Retrieve a saved hike plan |
| GET | `/trails/search` | Search trails by location and difficulty |
