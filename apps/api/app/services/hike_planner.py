import logging
import time

from app.config import settings
from app.models.hike import PlanRequest, Trail
from app.models.trail_candidate import ScoredTrail
from app.providers.overpass import OverpassProvider
from app.services.ai_selector import select_trails
from app.services.geocoder import GeocodingError, geocode
from app.services.presenter import present_trails
from app.services.scorer import score_candidates

logger = logging.getLogger(__name__)

TOP_N = 3
SEARCH_RADII_KM = [10, 25, 50, 100]
OVERPASS_BUDGET_SECONDS = 15.0


async def plan_hike(request: PlanRequest) -> list[Trail]:
    """Orchestrate: geocode → search → pre-filter → AI select (or deterministic top N) → present."""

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
            break

    if not candidates:
        return []

    # 3. Deterministic pre-filter and score
    scored = score_candidates(
        candidates,
        difficulty=request.difficulty,
        duration=request.duration,
        scenery=request.scenery,
    )

    # 4. Enrich top candidates with geometry-based distance/elevation
    enrich_count = min(len(scored), 15)  # enrich more than TOP_N since LLM picks from these
    top_candidates = [s.candidate for s in scored[:enrich_count]]
    try:
        enriched = await provider.enrich_candidates(top_candidates)
        for i in range(len(enriched)):
            scored[i] = scored[i].model_copy(update={"candidate": enriched[i]})
    except Exception:
        logger.warning("Geometry enrichment failed, using original data")

    # 5. AI selection: LLM picks best 3 from pre-filtered candidates
    selected_scored: list[ScoredTrail] = scored[:TOP_N]  # default: deterministic top 3
    enrichments = None

    if settings.ai_enrichment_enabled and settings.openai_api_key:
        try:
            selections = await select_trails(scored[:enrich_count], request)
            if selections:
                # Reorder scored trails based on LLM selection
                selected_scored = []
                from app.services.ai_enricher import TrailEnrichment
                enrichments = []
                for sel in selections[:TOP_N]:
                    selected_scored.append(scored[sel.index])
                    enrichments.append(TrailEnrichment(
                        description=sel.description,
                        why_fits=sel.why_fits,
                        safety_notes=sel.safety_notes,
                    ))
        except Exception:
            logger.warning("AI selection failed, using deterministic ranking")

    # 6. Present as Trail response objects
    trails = present_trails(
        selected_scored,
        location=request.location,
        top_n=TOP_N,
        enrichments=enrichments,
        requested_difficulty=request.difficulty,
    )
    return trails
