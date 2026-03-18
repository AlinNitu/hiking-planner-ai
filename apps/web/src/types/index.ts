// Shared TypeScript types — mirror the Pydantic models in apps/api/app/models/
// These are hand-maintained at MVP scale.
// Future: auto-generate from FastAPI's OpenAPI schema using openapi-typescript.

export interface HealthResponse {
  status: string;
}

export interface Trail {
  id: string;
  name: string;
  location: string;
  distance: string;
  elevation: string;
  duration: string;
  difficulty: "Easy" | "Moderate" | "Challenging";
  image: string;
  description: string;
  why_fits: string;
  safety_notes: string[];
}

export interface PlanRequest {
  location: string;
  difficulty: string;
  duration: string;
  scenery: string[];
  free_text?: string;
  lat?: number;
  lon?: number;
}

export interface PlanResponse {
  trails: Trail[];
}
