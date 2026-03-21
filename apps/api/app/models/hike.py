from pydantic import BaseModel


class PlanRequest(BaseModel):
    location: str = ""
    difficulty: str = ""
    duration: str = ""
    free_text: str = ""
    max_drive_km: int | None = None
    exclude_trails: list[str] = []
    lat: float | None = None
    lon: float | None = None


class WaypointModel(BaseModel):
    name: str
    lat: float
    lon: float


class TrailSegment(BaseModel):
    name: str
    duration: str
    description: str


class Trail(BaseModel):
    id: str
    name: str
    location: str
    distance: str
    elevation: str
    duration: str
    difficulty: str
    image: str
    description: str
    why_fits: str
    safety_notes: list[str]
    practical_tips: list[str] = []
    image_attribution: str = ""
    has_map: bool = True
    waypoints: list[WaypointModel] = []
    route_polyline: list[list[float]] = []  # detailed route: [[lon, lat, elevation?], ...]
    trail_marking: str = ""
    trail_type: str = ""
    segments: list[TrailSegment] = []
    transport_options: list[str] = []
    extensions: list[str] = []


class LocationSuggestion(BaseModel):
    name: str
    lat: float
    lon: float


class PlanResponse(BaseModel):
    trails: list[Trail]
    suggestion: LocationSuggestion | None = None