import logging
import math

import httpx

from app.models.trail_candidate import TrailCandidate
from app.providers.base import TrailProvider

logger = logging.getLogger(__name__)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Haversine distance between two points in km."""
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _compute_distance_from_geometry(members: list[dict]) -> float | None:
    """Sum haversine distances along way geometries to estimate total trail length."""
    total_km = 0.0
    for member in members:
        geometry = member.get("geometry", [])
        if len(geometry) < 2:
            continue
        for i in range(1, len(geometry)):
            total_km += _haversine_km(
                geometry[i - 1]["lat"],
                geometry[i - 1]["lon"],
                geometry[i]["lat"],
                geometry[i]["lon"],
            )
    return round(total_km, 1) if total_km > 0 else None


def _compute_elevation_from_geometry(members: list[dict]) -> float | None:
    """Estimate elevation gain from node elevations in geometry (if tagged)."""
    # Overpass geom doesn't include elevation by default — this is a placeholder
    # for future enhancement with SRTM/DEM data
    return None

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

_GEOM_QUERY_TEMPLATE = """
[out:json][timeout:15];
({id_filters});
out body geom;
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

    # Parse distance from various OSM distance tags
    distance_km: float | None = None
    raw_distance = tags.get("distance") or tags.get("length") or tags.get("ref:length")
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

        data = await self._query_mirrors(query)
        if data is None:
            return []

        elements = data.get("elements", [])
        logger.info("Overpass search returned %d elements", len(elements))
        return self._parse_elements(elements)

    async def _query_mirrors(self, query: str) -> dict | None:
        """Try each Overpass mirror until one returns valid JSON."""
        for mirror_url in OVERPASS_MIRRORS:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.post(
                        mirror_url,
                        data={"data": query},
                        headers=_HEADERS,
                    )
                    resp.raise_for_status()

                if not resp.content or not resp.content.strip():
                    logger.warning("Overpass mirror %s returned empty body", mirror_url)
                    continue

                try:
                    data = resp.json()
                except ValueError:
                    logger.warning("Overpass mirror %s returned non-JSON", mirror_url)
                    continue

                return data

            except Exception as e:
                logger.warning("Overpass mirror %s failed: %s", mirror_url, e)
                continue

        return None

    async def enrich_candidates(
        self,
        candidates: list[TrailCandidate],
    ) -> list[TrailCandidate]:
        """Fetch geometry for candidates missing distance or elevation and compute them."""
        needs_enrichment = [
            c for c in candidates
            if c.source_id.startswith("osm:")
            and (c.distance_km is None or c.elevation_gain_m is None)
        ]
        if not needs_enrichment:
            return candidates

        # Build Overpass query for the specific relation IDs
        id_filters = "\n".join(
            f"relation({c.source_id.split('/')[-1]});"
            for c in needs_enrichment
        )
        query = _GEOM_QUERY_TEMPLATE.format(id_filters=id_filters)

        data = await self._query_mirrors(query)
        if data is None:
            logger.warning("Geometry enrichment query failed")
            return candidates

        # Build maps from relation ID → computed distance and parsed elevation
        geom_distances: dict[str, float] = {}
        tag_elevations: dict[str, float] = {}
        for el in data.get("elements", []):
            rel_id = str(el.get("id", ""))
            if not rel_id:
                continue

            # Compute distance from geometry
            members = el.get("members", [])
            if members:
                dist = _compute_distance_from_geometry(members)
                if dist:
                    geom_distances[rel_id] = dist

            # Parse ascent/descent from relation tags
            tags = el.get("tags", {})
            raw_ascent = tags.get("ascent")
            if raw_ascent:
                try:
                    cleaned = raw_ascent.replace("m", "").replace(",", ".").strip()
                    tag_elevations[rel_id] = float(cleaned)
                except ValueError:
                    pass

        # Apply enrichment
        result: list[TrailCandidate] = []
        enriched_count = 0
        for c in candidates:
            if c.source_id.startswith("osm:") and (c.distance_km is None or c.elevation_gain_m is None):
                rel_id = c.source_id.split("/")[-1]
                updates: dict[str, float] = {}
                if c.distance_km is None and rel_id in geom_distances:
                    updates["distance_km"] = geom_distances[rel_id]
                if c.elevation_gain_m is None and rel_id in tag_elevations:
                    updates["elevation_gain_m"] = tag_elevations[rel_id]
                if updates:
                    c = c.model_copy(update=updates)
                    enriched_count += 1
            result.append(c)

        logger.info("Enriched %d/%d candidates with geometry/elevation data", enriched_count, len(needs_enrichment))
        return result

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
