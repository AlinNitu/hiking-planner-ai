import logging
import re

from app.config import settings
from app.models.hike import LocationSuggestion, PlanRequest, PlanResponse, Trail, TrailSegment, WaypointModel
from app.services.ai_recommender import TrailRecommendation, recommend_trails
from app.services.geocoder import GeocodingError, _haversine_km, geocode, geocode_destination, geocode_waypoint
from app.services.photo_fetcher import TrailPhoto, fetch_trail_photo
from app.services.router import route_waypoints

logger = logging.getLogger(__name__)

TOP_N = 3
LLM_REQUEST_COUNT = 5  # ask for more than TOP_N to have a buffer for geocoding failures

_DEFAULT_IMAGE = "/images/tree-pic.jpg"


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

    segments = [
        TrailSegment(name=s.name, duration=s.duration, description=s.description)
        for s in rec.segments
    ]

    return Trail(
        id=f"ai:{_slugify(rec.name)}",
        name=rec.name,
        location=location,
        distance=_format_distance(rec.distance_km),
        elevation=_format_elevation(rec.elevation_gain_m),
        duration=_format_duration(rec.estimated_hours),
        difficulty=rec.difficulty,
        image=photo.url if photo else _DEFAULT_IMAGE,
        description=rec.description,
        why_fits=rec.why_fits,
        safety_notes=rec.safety_notes,
        practical_tips=rec.practical_tips,
        image_attribution=photo.attribution if photo else "",
        has_map=has_map,
        waypoints=waypoints,
        route_polyline=route_polyline or [],
        trail_marking=rec.trail_marking,
        trail_type=rec.trail_type,
        segments=segments,
        transport_options=rec.transport_options,
        extensions=rec.extensions,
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
            # No geocodable name, but LLM provided coordinates — use those directly
            if rec.destination_lat is not None and rec.destination_lon is not None:
                logger.info("Dest using LLM coords (no name): (%s, %s)", rec.destination_lat, rec.destination_lon)
                return WaypointModel(name=rec.name, lat=rec.destination_lat, lon=rec.destination_lon)
            return None
        try:
            result = await geocode_destination(rec.destination_point, near_lat, near_lon)
            if result:
                geo_lat, geo_lon = result[1], result[2]
                # Validate: if LLM provided coords, check geocoded result isn't wildly off
                if rec.destination_lat is not None and rec.destination_lon is not None:
                    geo_dist = _haversine_km(geo_lat, geo_lon, rec.destination_lat, rec.destination_lon)
                    # Also check if geocoded dest is suspiciously close to start (same town)
                    start_dist = _haversine_km(geo_lat, geo_lon, near_lat, near_lon) if near_lat != 0 else 999
                    llm_start_dist = _haversine_km(rec.destination_lat, rec.destination_lon, near_lat, near_lon) if near_lat != 0 else 999

                    if geo_dist > 15 and llm_start_dist > 2:
                        logger.warning(
                            "Dest geocoded to %.1fkm from LLM coords — using LLM coords. "
                            "Geocoded: (%.4f,%.4f), LLM: (%.4f,%.4f)",
                            geo_dist, geo_lat, geo_lon, rec.destination_lat, rec.destination_lon,
                        )
                        return WaypointModel(name=result[0], lat=rec.destination_lat, lon=rec.destination_lon)

                    if start_dist < 1 and llm_start_dist > 2:
                        logger.warning(
                            "Dest geocoded inside start town (%.1fkm) — using LLM coords. "
                            "Geocoded: (%.4f,%.4f), LLM: (%.4f,%.4f)",
                            start_dist, geo_lat, geo_lon, rec.destination_lat, rec.destination_lon,
                        )
                        return WaypointModel(name=result[0], lat=rec.destination_lat, lon=rec.destination_lon)

                logger.info("Dest geocoded: '%s' → (%s, %s)", rec.destination_point, geo_lat, geo_lon)
                return WaypointModel(name=result[0], lat=geo_lat, lon=geo_lon)
        except Exception:
            logger.exception("Dest geocoding crashed for '%s'", rec.destination_point)

        # Geocoding failed entirely — fall back to LLM coordinates
        if rec.destination_lat is not None and rec.destination_lon is not None:
            dest_name = rec.destination_point.split(",")[0].strip()
            logger.info("Dest geocoding failed, using LLM coords: '%s' → (%s, %s)", dest_name, rec.destination_lat, rec.destination_lon)
            return WaypointModel(name=dest_name, lat=rec.destination_lat, lon=rec.destination_lon)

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

    # Dedup photos: if the same URL appears for multiple trails, it's generic junk
    photo_urls: dict[str, int] = {}
    for _, _, _, photo in results:
        if photo and photo.url:
            photo_urls[photo.url] = photo_urls.get(photo.url, 0) + 1
    duplicate_photo_urls = {url for url, count in photo_urls.items() if count > 1}
    if duplicate_photo_urls:
        logger.info("Rejecting %d duplicate photo URL(s) shared across trails", len(duplicate_photo_urls))

    # Separate trails with maps from those without
    mapped_trails: list[Trail] = []
    unmapped_trails: list[Trail] = []

    for i, rec in enumerate(recs):
        start_wp, dest_wp, route, photo = results[i]
        has_map = dest_wp is not None and route is not None and len(route) >= 2

        # Reject duplicate photos (same image for multiple trails = not trail-specific)
        if photo and photo.url in duplicate_photo_urls:
            photo = None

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

    # No API key configured
    logger.warning("AI enrichment disabled or no API key — returning empty results")
    return PlanResponse(trails=[])
