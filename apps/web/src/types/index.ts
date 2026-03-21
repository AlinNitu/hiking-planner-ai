// Shared TypeScript types — mirror the Pydantic models in apps/api/app/models/
// These are hand-maintained at MVP scale.
// Future: auto-generate from FastAPI's OpenAPI schema using openapi-typescript.

export interface HealthResponse {
  status: string;
}

export interface Waypoint {
  name: string;
  lat: number;
  lon: number;
}

export interface TrailSegment {
  name: string;
  duration: string;
  description: string;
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
  practical_tips: string[];
  image_attribution: string;
  has_map: boolean;
  waypoints: Waypoint[];
  route_polyline: number[][];  // detailed route: [[lon, lat], ...]
  trail_marking: string;
  trail_type: string;
  segments: TrailSegment[];
  transport_options: string[];
  extensions: string[];
}

export interface PlanRequest {
  location: string;
  duration: string;
  difficulty?: string;
  free_text?: string;
  max_drive_km?: number;
  exclude_trails?: string[];
  lat?: number;
  lon?: number;
}

export interface LocationSuggestion {
  name: string;
  lat: number;
  lon: number;
}

export interface PlanResponse {
  trails: Trail[];
  suggestion?: LocationSuggestion;
}

export interface QAEntry {
  question: string;
  answer: string;
}

export interface TrailAskResponse {
  answer: string;
}
