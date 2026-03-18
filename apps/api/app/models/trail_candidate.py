from pydantic import BaseModel


class TrailCandidate(BaseModel):
    """Raw trail data from an external provider, before scoring."""

    source_id: str  # e.g. "osm:relation/12345"
    name: str
    lat: float
    lon: float
    distance_km: float | None = None
    elevation_gain_m: float | None = None
    surface: str | None = None  # "paved", "gravel", "dirt"
    sac_scale: str | None = None  # OSM: "hiking", "mountain_hiking", etc.
    tags: dict[str, str] = {}  # raw provider tags for scenery inference


class ScoredTrail(BaseModel):
    """A trail candidate after deterministic scoring."""

    candidate: TrailCandidate
    score: float  # 0.0–1.0 composite
    score_breakdown: dict[str, float]  # e.g. {"difficulty": 0.9, "duration": 0.7}
