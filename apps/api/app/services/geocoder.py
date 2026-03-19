import asyncio
import logging
import re
import time

import httpx

logger = logging.getLogger(__name__)

# Simple rate limiter for Nominatim (1 request per second)
_nominatim_last_call: float = 0.0
_nominatim_lock = asyncio.Lock()


async def _nominatim_rate_limit():
    """Ensure at least 1.1 seconds between Nominatim calls."""
    global _nominatim_last_call
    async with _nominatim_lock:
        now = time.monotonic()
        wait = max(0, 1.1 - (now - _nominatim_last_call))
        if wait > 0:
            await asyncio.sleep(wait)
        _nominatim_last_call = time.monotonic()

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
PHOTON_URL = "https://photon.komoot.io/api"
OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]


class GeocodingError(Exception):
    """Raised when geocoding fails or returns no results."""


async def geocode(location: str) -> tuple[float, float]:
    """Geocode a location string to (lat, lon) using Nominatim.

    Raises GeocodingError if no results are found.
    """
    params = {
        "q": location,
        "format": "json",
        "limit": 1,
    }
    headers = {
        "User-Agent": "HikingPlannerAI/0.1 (development)",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(NOMINATIM_URL, params=params, headers=headers)
        resp.raise_for_status()

    results = resp.json()
    if not results:
        raise GeocodingError(f"Could not find location: {location}")

    lat = float(results[0]["lat"])
    lon = float(results[0]["lon"])
    return lat, lon


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Approximate distance in km between two points."""
    import math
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


# Max distance from the search area — reject results further than this
MAX_WAYPOINT_DISTANCE_KM = 100.0

# Photon osm_key/osm_value → priority score for geographic features
# Higher = better match for a hiking destination
_PHOTON_FEATURE_PRIORITY: dict[tuple[str, str], int] = {
    ("natural", "peak"): 10,
    ("natural", "saddle"): 10,
    ("natural", "ridge"): 9,
    ("natural", "volcano"): 9,
    ("tourism", "alpine_hut"): 8,
    ("amenity", "shelter"): 8,
    ("natural", "water"): 7,
    ("natural", "lake"): 7,
    ("waterway", "waterfall"): 7,
    ("tourism", "viewpoint"): 7,
    ("natural", "cave_entrance"): 6,
    ("place", "locality"): 3,
    ("place", "hamlet"): 3,
    ("place", "village"): 2,
    ("place", "neighbourhood"): 1,
    ("waterway", "stream"): 1,
    ("highway", "residential"): 0,
}

# Nominatim class/type → priority score
_NOMINATIM_FEATURE_PRIORITY: dict[tuple[str, str], int] = {
    ("natural", "peak"): 10,
    ("natural", "saddle"): 10,
    ("natural", "ridge"): 9,
    ("tourism", "alpine_hut"): 8,
    ("natural", "water"): 7,
    ("waterway", "waterfall"): 7,
    ("place", "locality"): 3,
    ("place", "hamlet"): 3,
    ("place", "village"): 2,
    ("place", "neighbourhood"): 1,
}


def _photon_feature_score(feature: dict) -> int:
    """Score a Photon result by how likely it is to be a hiking destination."""
    props = feature.get("properties", {})
    key = props.get("osm_key", "")
    value = props.get("osm_value", "")
    return _PHOTON_FEATURE_PRIORITY.get((key, value), 2)


def _nominatim_feature_score(result: dict) -> int:
    """Score a Nominatim result by how likely it is to be a hiking destination."""
    cls = result.get("class", "")
    typ = result.get("type", "")
    return _NOMINATIM_FEATURE_PRIORITY.get((cls, typ), 2)


async def _try_photon(
    name: str, near_lat: float, near_lon: float, prefer_features: bool = False
) -> tuple[float, float] | None:
    """Try Photon geocoder. Returns (lat, lon) or None."""
    headers = {"User-Agent": "HikingPlannerAI/0.1 (development)"}
    params = {"q": name, "lat": str(near_lat), "lon": str(near_lon), "limit": "5"}

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(PHOTON_URL, params=params, headers=headers)

        if resp.status_code != 200:
            logger.warning("Photon returned %d for '%s'", resp.status_code, name)
            return None

        data = resp.json()
        features = data.get("features", [])
        logger.debug("Photon '%s': %d features, status=%d", name, len(features), resp.status_code)

        # Filter to within distance limit
        valid: list[tuple[dict, float, float]] = []
        for feature in features:
            coords = feature.get("geometry", {}).get("coordinates")
            if not coords or len(coords) < 2:
                continue
            lon, lat = float(coords[0]), float(coords[1])
            dist = _haversine_km(near_lat, near_lon, lat, lon)
            if dist <= MAX_WAYPOINT_DISTANCE_KM:
                valid.append((feature, lat, lon))

        if not valid:
            logger.warning("Photon '%s': %d features but none within %dkm of (%s,%s)", name, len(features), MAX_WAYPOINT_DISTANCE_KM, near_lat, near_lon)
            return None

        if prefer_features:
            # Reject obvious non-destinations (streets, neighborhoods, bus stops)
            PHOTON_REJECTED = {
                ("highway", "residential"), ("highway", "tertiary"),
                ("highway", "secondary"), ("highway", "primary"),
                ("highway", "service"), ("highway", "construction"),
                ("highway", "bus_stop"),
                ("place", "neighbourhood"), ("place", "suburb"),
                ("place", "city"), ("place", "town"),
                ("shop", ""), ("office", ""),
            }
            geo_valid = [
                x for x in valid
                if (x[0].get("properties", {}).get("osm_key", ""),
                    x[0].get("properties", {}).get("osm_value", "")) not in PHOTON_REJECTED
            ]

            if geo_valid:
                query_name = name.split(",")[0].strip().lower()

                def sort_key(x: tuple[dict, float, float]) -> tuple[int, int, float]:
                    score = _photon_feature_score(x[0])
                    result_name = x[0].get("properties", {}).get("name", "").lower()
                    name_match = 0 if query_name in result_name or result_name in query_name else 1
                    dist = _haversine_km(near_lat, near_lon, x[1], x[2])
                    return (-score, name_match, dist)

                geo_valid.sort(key=sort_key)
                best = geo_valid[0]
                props = best[0].get("properties", {})
                logger.debug(
                    "Photon prefer_features: picked '%s' (%s=%s) for '%s'",
                    props.get("name"), props.get("osm_key"), props.get("osm_value"), name,
                )
                return (best[1], best[2])

            # Nothing passed — return None so next variant is tried
            return None

        return (valid[0][1], valid[0][2])
    except Exception:
        logger.exception("Geocoder request failed for '%s'", name)
    return None


async def _try_nominatim(
    name: str, near_lat: float, near_lon: float, prefer_features: bool = False
) -> tuple[float, float] | None:
    """Try Nominatim geocoder with a bounded viewbox. Returns (lat, lon) or None."""
    await _nominatim_rate_limit()
    headers = {"User-Agent": "HikingPlannerAI/0.1 (development)"}
    viewbox = f"{near_lon - 0.5},{near_lat + 0.5},{near_lon + 0.5},{near_lat - 0.5}"
    params = {
        "q": name,
        "format": "json",
        "limit": "5",
        "viewbox": viewbox,
        "bounded": "1",
    }

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(NOMINATIM_URL, params=params, headers=headers)
            resp.raise_for_status()

        results = resp.json()

        valid: list[tuple[dict, float, float]] = []
        for r in results:
            lat, lon = float(r["lat"]), float(r["lon"])
            if _haversine_km(near_lat, near_lon, lat, lon) <= MAX_WAYPOINT_DISTANCE_KM:
                valid.append((r, lat, lon))

        if not valid:
            return None

        if prefer_features:
            MIN_FEATURE_SCORE = 5
            geo_valid = [x for x in valid if _nominatim_feature_score(x[0]) >= MIN_FEATURE_SCORE]

            if geo_valid:
                geo_valid.sort(
                    key=lambda x: (
                        -_nominatim_feature_score(x[0]),
                        _haversine_km(near_lat, near_lon, x[1], x[2]),
                    )
                )
                best = geo_valid[0]
                logger.debug(
                    "Nominatim prefer_features: picked class=%s type=%s for '%s'",
                    best[0].get("class"), best[0].get("type"), name,
                )
                return (best[1], best[2])

            return None

        return (valid[0][1], valid[0][2])
    except Exception:
        logger.exception("Geocoder request failed for '%s'", name)
    return None


def _strip_elevation(name: str) -> str:
    """Remove elevation hints like '(1753m)', '(approx. 1622m)', '(about 1750m)' from place names."""
    import re
    return re.sub(r"\s*\([^)]*\d+\s*m\)", "", name).strip()


def _name_variants(name: str) -> list[str]:
    """Generate search variants for a place name, short names first."""
    clean = _strip_elevation(name)
    parts = [p.strip() for p in clean.split(",") if p.strip()]
    variants: list[str] = []

    # Short name first (just the landmark, e.g., "Clăbucetul Taurului")
    if parts:
        variants.append(parts[0])

    # Landmark + first qualifier (e.g., "Clăbucetul Taurului, Azuga")
    if len(parts) >= 2:
        variants.append(f"{parts[0]}, {parts[1]}")

    # Full name
    variants.append(clean)

    # If it starts with "Vârful", also try without the prefix
    if parts and "Vârful " in parts[0]:
        without_prefix = parts[0].replace("Vârful ", "")
        variants.append(without_prefix)
        variants.append(f"{without_prefix} peak")

    # Strip Romanian filler words (de pe, de la, din) for shorter search
    if parts:
        simplified = re.sub(r"\b(de pe|de la|din)\b", " ", parts[0])
        simplified = re.sub(r"\s+", " ", simplified).strip()
        if simplified != parts[0]:
            variants.append(simplified)

    # Deduplicate while preserving order
    seen: set[str] = set()
    unique: list[str] = []
    for v in variants:
        if v not in seen:
            seen.add(v)
            unique.append(v)

    return unique


async def geocode_waypoint(
    name: str,
    near_lat: float,
    near_lon: float,
    prefer_features: bool = False,
) -> tuple[str, float, float] | None:
    """Geocode a waypoint name. Tries multiple name variants with Photon then Nominatim.

    If prefer_features=True, prioritizes geographic features (peaks, huts)
    over settlements and streets.

    Returns (name, lat, lon) or None if not found.
    """
    variants = _name_variants(name)

    # Phase 1: Try all variants on Photon (fast, no rate limit)
    for variant in variants:
        result = await _try_photon(variant, near_lat, near_lon, prefer_features)
        if result:
            logger.info("Photon geocoded '%s' (variant '%s') → (%s, %s)", name, variant, result[0], result[1])
            return (name, result[0], result[1])

    # Phase 2: Try only the first variant on Nominatim (rate limited)
    if variants:
        result = await _try_nominatim(variants[0], near_lat, near_lon, prefer_features)
        if result:
            logger.info("Nominatim geocoded '%s' (variant '%s') → (%s, %s)", name, variants[0], result[0], result[1])
            return (name, result[0], result[1])

    logger.warning("Could not geocode '%s' with any variant: %s", name, variants)
    return None


def _extract_search_name(name: str) -> str:
    """Extract the core landmark name for Overpass search."""
    clean = _strip_elevation(name)
    # Take just the first part (before comma)
    core = clean.split(",")[0].strip()
    # Remove common prefixes that OSM doesn't use in names
    for prefix in ["Vârful ", "Cabana ", "Refugiul ", "Lacul ", "Cascada "]:
        if core.startswith(prefix):
            # Keep both with and without prefix for search
            return core
    return core


_OVERPASS_QUERY = """
[out:json][timeout:10];
(
  node["natural"~"peak|saddle|ridge|volcano"]["name"~"{name}",i](around:{radius},{lat},{lon});
  node["tourism"~"alpine_hut|viewpoint"]["name"~"{name}",i](around:{radius},{lat},{lon});
  node["amenity"="shelter"]["name"~"{name}",i](around:{radius},{lat},{lon});
  node["natural"~"water|lake"]["name"~"{name}",i](around:{radius},{lat},{lon});
  node["waterway"="waterfall"]["name"~"{name}",i](around:{radius},{lat},{lon});
);
out;
"""


async def _try_nominatim_destination(
    name: str, near_lat: float, near_lon: float
) -> tuple[float, float] | None:
    """Search Nominatim for a hiking destination, filtering to geographic features only."""
    await _nominatim_rate_limit()
    headers = {"User-Agent": "HikingPlannerAI/0.1 (development)"}
    viewbox = f"{near_lon - 0.5},{near_lat + 0.5},{near_lon + 0.5},{near_lat - 0.5}"
    params = {
        "q": name,
        "format": "json",
        "limit": "5",
        "viewbox": viewbox,
        "bounded": "1",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(NOMINATIM_URL, params=params, headers=headers)
            resp.raise_for_status()

        results = resp.json()

        # Only accept geographic features — peaks, huts, etc.
        # Accept any plausible hiking destination — be permissive here
        # since we already filtered by viewbox proximity
        REJECTED_TYPES = {
            ("highway", "residential"), ("highway", "tertiary"),
            ("highway", "secondary"), ("highway", "primary"),
            ("highway", "service"), ("highway", "construction"),
            ("place", "neighbourhood"), ("place", "suburb"),
            ("place", "city"), ("place", "town"),
            ("shop", ""), ("office", ""),
            ("building", "yes"), ("building", "residential"),
        }
        # Also reject tracks/paths — we want the destination, not the trail itself
        REJECTED_PREFIXES = {"highway"}

        for r in results:
            cls, typ = r.get("class", ""), r.get("type", "")
            if (cls, typ) in REJECTED_TYPES or cls in REJECTED_PREFIXES:
                continue
            lat, lon = float(r["lat"]), float(r["lon"])
            if _haversine_km(near_lat, near_lon, lat, lon) <= MAX_WAYPOINT_DISTANCE_KM:
                logger.info(
                    "Nominatim destination: '%s' → %s (%s=%s) at (%s, %s)",
                    name, r.get("display_name", "")[:50], cls, typ, lat, lon,
                )
                return (lat, lon)
    except Exception:
        logger.debug("Nominatim destination search failed for '%s'", name)
    return None


async def geocode_destination(
    name: str,
    near_lat: float,
    near_lon: float,
) -> tuple[str, float, float] | None:
    """Geocode a hiking destination (peak, cabin, lake, etc.).

    Uses Nominatim with strict feature-type filtering — only accepts peaks,
    huts, viewpoints, etc. Tries multiple name variants.
    Falls back to Photon with prefer_features as last resort.

    Returns (name, lat, lon) or None if not found.
    """
    variants = _name_variants(name)

    # Phase 1: Try all variants on Photon (fast, no rate limit)
    for variant in variants:
        result = await _try_photon(variant, near_lat, near_lon, prefer_features=True)
        if result:
            logger.info("Photon geocoded destination '%s' (variant '%s') → (%s, %s)", name, variant, result[0], result[1])
            return (name, result[0], result[1])

    # Phase 2: Try first variant on Nominatim (single call, rate limited)
    if variants:
        result = await _try_nominatim_destination(variants[0], near_lat, near_lon)
        if result:
            return (name, result[0], result[1])

    logger.warning("Could not geocode destination '%s'", name)
    return None
