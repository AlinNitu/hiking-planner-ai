import logging

import httpx

from app.models.trail_candidate import TrailCandidate
from app.providers.base import TrailProvider

logger = logging.getLogger(__name__)

# Mirrors in priority order — try each until one responds
OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

# Overpass QL: fetch hiking routes near a point
_QUERY_TEMPLATE = """
[out:json][timeout:15];
relation["route"="hiking"](around:{radius},{lat},{lon});
out tags center;
"""

_HEADERS = {"User-Agent": "HikingPlannerAI/0.1 (development)"}


def _parse_element(element: dict) -> TrailCandidate | None:
    """Convert a single Overpass JSON element to a TrailCandidate."""
    tags = element.get("tags", {})
    name = tags.get("name", "").strip()
    if not name:
        return None  # skip unnamed trails

    # Get coordinates: relations use "center", ways may have "center" from out center
    center = element.get("center", {})
    lat = center.get("lat", element.get("lat"))
    lon = center.get("lon", element.get("lon"))
    if lat is None or lon is None:
        return None

    # Parse distance from the "distance" tag (km) if available
    distance_km: float | None = None
    raw_distance = tags.get("distance")
    if raw_distance:
        try:
            cleaned = raw_distance.replace("km", "").replace(",", ".").strip()
            distance_km = float(cleaned)
        except ValueError:
            pass

    # Parse elevation gain from "ascent" tag (meters)
    elevation_gain_m: float | None = None
    raw_ascent = tags.get("ascent")
    if raw_ascent:
        try:
            cleaned = raw_ascent.replace("m", "").replace(",", ".").strip()
            elevation_gain_m = float(cleaned)
        except ValueError:
            pass

    element_type = element.get("type", "way")
    element_id = element.get("id", 0)

    return TrailCandidate(
        source_id=f"osm:{element_type}/{element_id}",
        name=name,
        lat=lat,
        lon=lon,
        distance_km=distance_km,
        elevation_gain_m=elevation_gain_m,
        surface=tags.get("surface"),
        sac_scale=tags.get("sac_scale"),
        tags=tags,
    )


class OverpassProvider(TrailProvider):
    """Fetches hiking trails from OpenStreetMap via the Overpass API."""

    async def search(
        self,
        lat: float,
        lon: float,
        radius_km: float = 25.0,
    ) -> list[TrailCandidate]:
        radius_m = int(radius_km * 1000)
        query = _QUERY_TEMPLATE.format(radius=radius_m, lat=lat, lon=lon)

        # Try each mirror until one works
        last_error: Exception | None = None
        for mirror_url in OVERPASS_MIRRORS:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.post(
                        mirror_url,
                        data={"data": query},
                        headers=_HEADERS,
                    )
                    resp.raise_for_status()

                # Guard against empty or non-JSON responses
                if not resp.content or not resp.content.strip():
                    logger.warning("Overpass mirror %s returned empty body", mirror_url)
                    continue

                try:
                    data = resp.json()
                except ValueError:
                    logger.warning("Overpass mirror %s returned non-JSON", mirror_url)
                    continue

                elements = data.get("elements", [])
                logger.info("Overpass mirror %s returned %d elements", mirror_url, len(elements))
                return self._parse_elements(elements)

            except Exception as e:
                last_error = e
                logger.warning("Overpass mirror %s failed: %s", mirror_url, e)
                continue

        # All mirrors failed
        if last_error:
            raise last_error
        return []

    def _parse_elements(self, elements: list[dict]) -> list[TrailCandidate]:
        candidates: list[TrailCandidate] = []
        seen_names: set[str] = set()

        for el in elements:
            candidate = _parse_element(el)
            if candidate is None:
                continue
            name_lower = candidate.name.lower()
            if name_lower in seen_names:
                continue
            seen_names.add(name_lower)
            candidates.append(candidate)

        return candidates
