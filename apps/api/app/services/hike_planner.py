import logging
import re
import time

from app.config import settings
from app.models.hike import LocationSuggestion, PlanRequest, PlanResponse, Trail, WaypointModel
from app.models.trail_candidate import ScoredTrail
from app.providers.overpass import OverpassProvider
from app.services.ai_recommender import TrailRecommendation, recommend_trails
from app.services.geocoder import GeocodingError, _haversine_km, geocode, geocode_destination, geocode_waypoint
from app.services.photo_fetcher import TrailPhoto, fetch_trail_photo
from app.services.router import route_waypoints
from app.services.presenter import present_trails
from app.services.scorer import score_candidates

logger = logging.getLogger(__name__)

TOP_N = 3
LLM_REQUEST_COUNT = 5  # ask for more than TOP_N to have a buffer for geocoding failures
SEARCH_RADII_KM = [10, 25, 50, 100]
OVERPASS_BUDGET_SECONDS = 15.0

# Images rotated by difficulty
_IMAGES_BY_DIFFICULTY: dict[str, str] = {
    "Easy": "/images/trail-forest-waterfall.jpg",
    "Moderate": "/images/trail-alpine-lake.jpg",
    "Challenging": "/images/trail-mountain-sunset.jpg",
}
_DEFAULT_IMAGE = "/images/trail-alpine-lake.jpg"


def _slugify(name: str) -> str:
    """Generate a URL-safe slug from a trail name."""
    slug = name.lower().strip()
    slug = re.sub(r"[^a-z0-9\s-]", "", slug)
    slug = re.sub(r"[\s-]+", "-", slug)
    return slug[:80] or "trail"


def _format_distance(km: float | None) -> str:
    if km is None:
        return "Unknown"
    return f"~{km:.1f} km"


def _format_elevation(m: float | None) -> str:
    if m is None:
        return "Unknown"
    if m >= 1000:
        return f"~{m:,.0f} m"
    return f"~{int(m)} m"


def _format_duration(hours: float | None) -> str:
    if hours is None:
        return "Unknown"
    if hours < 1:
        return f"~{int(hours * 60)} minutes"
    if hours == int(hours):
        return f"~{int(hours)} hours"
    return f"~{hours:.1f} hours"


def _recommendation_to_trail(
    rec: TrailRecommendation,
    location: str,
    start_wp: WaypointModel | None = None,
    dest_wp: WaypointModel | None = None,
    route_polyline: list[list[float]] | None = None,
    photo: TrailPhoto | None = None,
    has_map: bool = True,
) -> Trail:
    """Convert an LLM recommendation to a Trail response object."""
    waypoints: list[WaypointModel] = []
    if start_wp:
        waypoints.append(start_wp)
    if dest_wp:
        waypoints.append(dest_wp)

    return Trail(
        id=f"ai:{_slugify(rec.name)}",
        name=rec.name,
        location=location,
        distance=_format_distance(rec.distance_km),
        elevation=_format_elevation(rec.elevation_gain_m),
        duration=_format_duration(rec.estimated_hours),
        difficulty=rec.difficulty,
        image=photo.url if photo else _IMAGES_BY_DIFFICULTY.get(rec.difficulty, _DEFAULT_IMAGE),
        description=rec.description,
        why_fits=rec.why_fits,
        safety_notes=rec.safety_notes,
        practical_tips=rec.practical_tips,
        image_attribution=photo.attribution if photo else "",
        has_map=has_map,
        waypoints=waypoints,
        route_polyline=route_polyline or [],
    )


async def _geocode_route_and_photo(
    rec: TrailRecommendation,
    near_lat: float,
    near_lon: float,
) -> tuple[WaypointModel | None, WaypointModel | None, list[list[float]] | None, TrailPhoto | None]:
    """Geocode start + destination, route between them, and fetch a photo."""
    start_wp: WaypointModel | None = None
    dest_wp: WaypointModel | None = None
    route: list[list[float]] | None = None
    photo: TrailPhoto | None = None

    # Geocode start (prefer towns/cities — default behavior)
    if rec.start_point:
        result = await geocode_waypoint(rec.start_point, near_lat, near_lon)
        if result:
            start_wp = WaypointModel(name=result[0], lat=result[1], lon=result[2])
            logger.info("Start geocoded: '%s' → (%s, %s)", rec.start_point, result[1], result[2])
        else:
            logger.warning("Start NOT geocoded: '%s'", rec.start_point)

    # Geocode destination + fetch photo in parallel
    import asyncio

    async def _geocode_dest():
        if not rec.destination_point:
            return None
        try:
            result = await geocode_destination(rec.destination_point, near_lat, near_lon)
            if result:
                logger.info("Dest geocoded: '%s' → (%s, %s)", rec.destination_point, result[1], result[2])
                return WaypointModel(name=result[0], lat=result[1], lon=result[2])
        except Exception:
            logger.exception("Dest geocoding crashed for '%s'", rec.destination_point)
        logger.warning("Dest NOT geocoded: '%s'", rec.destination_point)
        return None

    async def _fetch_photo():
        try:
            return await fetch_trail_photo(rec.destination_point, rec.mountain_range)
        except Exception:
            logger.debug("Photo fetch failed for '%s'", rec.name)
            return None

    dest_wp, photo = await asyncio.gather(_geocode_dest(), _fetch_photo())

    # Route: start → destination → start (round trip)
    if start_wp and dest_wp:
        coords = [
            (start_wp.lat, start_wp.lon),
            (dest_wp.lat, dest_wp.lon),
            (start_wp.lat, start_wp.lon),
        ]
        try:
            route = await route_waypoints(coords)
        except Exception:
            logger.warning("OSRM routing failed for '%s'", rec.name)

    return start_wp, dest_wp, route, photo


async def _llm_pipeline(request: PlanRequest) -> tuple[list[Trail], list[TrailRecommendation]]:
    """Primary pipeline: LLM recommends → geocode → route → keep only valid trails.

    Returns (valid_trails, all_recommendations) so caller can build suggestions if needed.
    """
    import asyncio

    recommendations = await recommend_trails(request)
    if not recommendations:
        return [], []

    # Ask for more than we need to buffer for geocoding failures
    recs = recommendations[:LLM_REQUEST_COUNT]

    near_lat = request.lat if request.lat is not None else 0.0
    near_lon = request.lon if request.lon is not None else 0.0

    # Geocode, route, and fetch photos for all trails in parallel
    tasks = [_geocode_route_and_photo(rec, near_lat, near_lon) for rec in recs]
    results = await asyncio.gather(*tasks)

    # Separate trails with maps from those without
    mapped_trails: list[Trail] = []
    unmapped_trails: list[Trail] = []

    for i, rec in enumerate(recs):
        start_wp, dest_wp, route, photo = results[i]
        has_map = dest_wp is not None and route is not None and len(route) >= 2

        if has_map:
            mapped_trails.append(
                _recommendation_to_trail(
                    rec, request.location,
                    start_wp=start_wp, dest_wp=dest_wp,
                    route_polyline=route, photo=photo,
                )
            )
        else:
            logger.info("Trail '%s' has no map (geocode=%s, route=%s)", rec.name, dest_wp is not None, route is not None)
            unmapped_trails.append(
                _recommendation_to_trail(
                    rec, request.location,
                    start_wp=start_wp, dest_wp=dest_wp,
                    route_polyline=route, photo=photo,
                    has_map=False,
                )
            )

    # Prioritize mapped trails, fill remaining slots with unmapped
    final_trails = mapped_trails[:TOP_N]
    remaining = TOP_N - len(final_trails)
    if remaining > 0:
        final_trails.extend(unmapped_trails[:remaining])

    logger.info("LLM pipeline: %d mapped + %d unmapped = %d trails", len(mapped_trails), min(remaining, len(unmapped_trails)), len(final_trails))
    return final_trails, recs


async def _osm_pipeline(request: PlanRequest) -> list[Trail]:
    """Fallback pipeline: Overpass search + deterministic scoring."""
    lat = request.lat
    lon = request.lon
    if lat is None or lon is None:
        if request.location:
            try:
                lat, lon = await geocode(request.location)
            except (GeocodingError, Exception):
                return []
        else:
            return []

    candidates = []
    provider = OverpassProvider()
    search_start = time.monotonic()
    for radius_km in SEARCH_RADII_KM:
        elapsed = time.monotonic() - search_start
        if elapsed > OVERPASS_BUDGET_SECONDS:
            break
        try:
            candidates = await provider.search(lat, lon, radius_km=radius_km)
            if len(candidates) >= TOP_N:
                break
        except Exception:
            break

    if not candidates:
        return []

    scored = score_candidates(
        candidates,
        difficulty=request.difficulty,
        duration=request.duration,
    )

    enrich_count = min(len(scored), TOP_N)
    top_candidates = [s.candidate for s in scored[:enrich_count]]
    try:
        enriched = await provider.enrich_candidates(top_candidates)
        for i in range(len(enriched)):
            scored[i] = scored[i].model_copy(update={"candidate": enriched[i]})
    except Exception:
        pass

    return present_trails(
        scored,
        location=request.location,
        top_n=TOP_N,
        requested_difficulty=request.difficulty,
    )


async def _build_suggestion(
    recs: list[TrailRecommendation],
    user_lat: float | None,
    user_lon: float | None,
) -> LocationSuggestion | None:
    """If the user's coordinates seem wrong, suggest the correct start location."""
    if not recs or user_lat is None or user_lon is None:
        return None

    # Use the first recommendation's start_point
    start_name = recs[0].start_point
    if not start_name:
        return None

    # Geocode without bias (use Nominatim globally)
    try:
        lat, lon = await geocode(start_name)
    except (GeocodingError, Exception):
        return None

    # If the LLM's start location is >50km from the user's autocomplete, suggest it
    dist = _haversine_km(user_lat, user_lon, lat, lon)
    if dist > 50:
        logger.info(
            "Location mismatch: user at (%.2f,%.2f), LLM start '%s' at (%.2f,%.2f), %.0fkm apart",
            user_lat, user_lon, start_name, lat, lon, dist,
        )
        return LocationSuggestion(name=start_name, lat=lat, lon=lon)

    return None


async def plan_hike(request: PlanRequest) -> PlanResponse:
    """Main orchestrator: try LLM recommendations first, fall back to OSM pipeline."""

    # Primary path: LLM recommendations
    if settings.ai_enrichment_enabled and settings.openai_api_key:
        trails, recs = await _llm_pipeline(request)
        logger.info("LLM pipeline returned %d trails", len(trails))

        if not trails and recs:
            # All geocoding failed — check if the user's location is wrong
            suggestion = await _build_suggestion(recs, request.lat, request.lon)
            return PlanResponse(trails=[], suggestion=suggestion)

        return PlanResponse(trails=trails)

    # Fallback: OSM pipeline (only when LLM is disabled or no API key)
    if request.lat is None or request.lon is None:
        if request.location:
            try:
                lat, lon = await geocode(request.location)
                request = request.model_copy(update={"lat": lat, "lon": lon})
            except (GeocodingError, Exception):
                logger.warning("Geocoding failed for fallback pipeline")
                return PlanResponse(trails=[])

    trails = await _osm_pipeline(request)
    logger.info("OSM fallback pipeline returned %d trails", len(trails))
    return PlanResponse(trails=trails)
