from app.data.trails import TRAIL_CATALOG, TRAIL_SCENERY
from app.models.trail_candidate import TrailCandidate
from app.providers.base import TrailProvider

# Map existing catalog trails to TrailCandidate format
_SAC_SCALE_MAP: dict[str, str] = {
    "Easy": "hiking",
    "Moderate": "mountain_hiking",
    "Challenging": "demanding_mountain_hiking",
}

# Approximate coordinates for the static catalog locations
_LOCATION_COORDS: dict[str, tuple[float, float]] = {
    "Zurich, Switzerland": (47.3769, 8.5417),
    "Interlaken, Switzerland": (46.6863, 7.8632),
    "Lucerne, Switzerland": (47.0502, 8.3093),
    "Grindelwald, Switzerland": (46.6243, 8.0413),
    "Meiringen, Switzerland": (46.7273, 8.1870),
}


def _parse_km(distance_str: str) -> float | None:
    """Extract km value from a string like '9.8 km'."""
    try:
        return float(distance_str.lower().replace("km", "").strip())
    except ValueError:
        return None


def _parse_meters(elevation_str: str) -> float | None:
    """Extract meters from a string like '720 m' or '1,120 m'."""
    try:
        return float(elevation_str.lower().replace("m", "").replace(",", "").strip())
    except ValueError:
        return None


class StaticProvider(TrailProvider):
    """Wraps the hardcoded trail catalog as a TrailProvider fallback."""

    async def search(
        self,
        lat: float,
        lon: float,
        radius_km: float = 25.0,
    ) -> list[TrailCandidate]:
        # The static catalog ignores lat/lon/radius — returns everything
        candidates: list[TrailCandidate] = []

        for trail in TRAIL_CATALOG:
            coords = _LOCATION_COORDS.get(trail.location, (lat, lon))
            scenery_tags = TRAIL_SCENERY.get(trail.id, [])

            tags: dict[str, str] = {}
            for tag in scenery_tags:
                tag_lower = tag.lower()
                if tag_lower == "lakes":
                    tags["natural"] = "water"
                elif tag_lower == "waterfalls":
                    tags["waterway"] = "waterfall"
                elif tag_lower == "forest":
                    tags["natural"] = "wood"
                elif tag_lower == "mountain views":
                    tags["natural"] = "peak"
                elif tag_lower == "wildlife":
                    tags["natural"] = "wildlife"

            candidates.append(
                TrailCandidate(
                    source_id=f"static:{trail.id}",
                    name=trail.name,
                    lat=coords[0],
                    lon=coords[1],
                    distance_km=_parse_km(trail.distance),
                    elevation_gain_m=_parse_meters(trail.elevation),
                    surface=None,
                    sac_scale=_SAC_SCALE_MAP.get(trail.difficulty),
                    tags=tags,
                )
            )

        return candidates
