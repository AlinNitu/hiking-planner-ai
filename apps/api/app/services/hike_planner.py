import logging
import time

from app.models.hike import PlanRequest, Trail
from app.providers.overpass import OverpassProvider
from app.services.geocoder import GeocodingError, geocode
from app.services.presenter import present_trails
from app.services.scorer import score_candidates

logger = logging.getLogger(__name__)

TOP_N = 3
SEARCH_RADII_KM = [10, 25, 50, 100]
OVERPASS_BUDGET_SECONDS = 15.0


async def plan_hike(request: PlanRequest) -> list[Trail]:
    """Orchestrate: geocode → provider (auto-expand radius) → scorer → presenter → top N."""

    # 1. Use provided coordinates or geocode the location
    lat = request.lat
    lon = request.lon
    if lat is not None and lon is not None:
        logger.info("Using pre-resolved coordinates (%s, %s)", lat, lon)
    elif request.location:
        try:
            lat, lon = await geocode(request.location)
        except GeocodingError:
            logger.warning("Geocoding failed for '%s'", request.location)
            return []
        except Exception:
            logger.exception("Unexpected geocoding error for '%s'", request.location)
            return []

    if lat is None or lon is None:
        return []

    # 2. Fetch trail candidates, expanding radius until we have enough
    candidates = []
    provider = OverpassProvider()
    search_start = time.monotonic()
    for radius_km in SEARCH_RADII_KM:
        elapsed = time.monotonic() - search_start
        if elapsed > OVERPASS_BUDGET_SECONDS:
            logger.warning("Overpass time budget exhausted (%.1fs), stopping", elapsed)
            break
        try:
            candidates = await provider.search(lat, lon, radius_km=radius_km)
            logger.info(
                "Overpass returned %d candidates at %dkm for (%s, %s)",
                len(candidates), radius_km, lat, lon,
            )
            if len(candidates) >= TOP_N:
                break
        except Exception:
            logger.exception("Overpass failed at %dkm radius", radius_km)
            break  # don't retry larger radii if the API itself is down

    if not candidates:
        return []

    # 3. Score and rank
    scored = score_candidates(
        candidates,
        difficulty=request.difficulty,
        duration=request.duration,
        scenery=request.scenery,
    )

    # 4. Present top N as Trail response objects
    trails = present_trails(scored, location=request.location, top_n=TOP_N)
    return trails