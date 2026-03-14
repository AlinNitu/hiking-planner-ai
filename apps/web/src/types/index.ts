// Shared TypeScript types — mirror the Pydantic models in apps/api/app/models/
// These are hand-maintained at MVP scale.
// Future: auto-generate from FastAPI's OpenAPI schema using openapi-typescript.

export interface HealthResponse {
  status: string;
}
