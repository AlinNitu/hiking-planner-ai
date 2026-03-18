from __future__ import annotations

from typing import TYPE_CHECKING

from app.models.hike import Trail
from app.models.trail_candidate import ScoredTrail
from app.services.scorer import (
    SAC_DIFFICULTY_MAP,
    _estimate_duration_hours,
)

if TYPE_CHECKING:
    from app.services.ai_enricher import TrailEnrichment

# Rotate placeholder images by difficulty
_IMAGES_BY_DIFFICULTY: dict[str, str] = {
    "Easy": "/images/trail-forest-waterfall.jpg",
    "Moderate": "/images/trail-alpine-lake.jpg",
    "Challenging": "/images/trail-mountain-sunset.jpg",
}
_DEFAULT_IMAGE = "/images/trail-alpine-lake.jpg"


def _format_distance(km: float | None) -> str:
    if km is None:
        return "Unknown"
    return f"{km:.1f} km"


def _format_elevation(m: float | None) -> str:
    if m is None:
        return "Unknown"
    if m >= 1000:
        return f"{m:,.0f} m"
    return f"{int(m)} m"


def _format_duration(hours: float | None) -> str:
    if hours is None:
        return "Unknown"
    if hours < 1:
        return f"{int(hours * 60)} minutes"
    if hours == int(hours):
        return f"{int(hours)} hours"
    return f"{hours:.1f} hours"


def _map_difficulty(sac_scale: str | None, fallback: str = "Moderate") -> str:
    if sac_scale is None:
        return fallback
    return SAC_DIFFICULTY_MAP.get(sac_scale, fallback)


def _build_why_fits(scored: ScoredTrail, location: str) -> str:
    """Build a human-readable explanation of why this trail was recommended."""
    reasons: list[str] = []
    candidate = scored.candidate
    breakdown = scored.score_breakdown

    difficulty = _map_difficulty(candidate.sac_scale)
    if breakdown.get("difficulty", 0) >= 0.8:
        reasons.append(f"{difficulty} difficulty as requested")

    if breakdown.get("duration", 0) >= 0.8:
        est = _estimate_duration_hours(candidate.distance_km, candidate.elevation_gain_m)
        if est:
            reasons.append(f"estimated {_format_duration(est)} fits your timeframe")

    if breakdown.get("scenery", 0) >= 0.5:
        reasons.append("matches your scenery preferences")

    if location:
        reasons.append(f"near {location}")

    if reasons:
        return "This trail matches because it " + " and ".join(reasons) + "."
    return f"A {difficulty.lower()} trail worth exploring."


def _build_safety_notes(candidate) -> list[str]:
    """Generate basic safety notes from trail metadata."""
    notes: list[str] = []
    difficulty = _map_difficulty(candidate.sac_scale)

    if difficulty == "Challenging":
        notes.append("This is a demanding trail — ensure you have proper equipment and experience.")
        notes.append("Check weather conditions before departure.")
    elif difficulty == "Moderate":
        notes.append("Some sections may be steep or uneven — wear appropriate footwear.")

    if candidate.elevation_gain_m and candidate.elevation_gain_m > 500:
        notes.append("Significant elevation gain — bring enough water and take breaks.")

    if candidate.surface == "dirt" or candidate.surface == "ground":
        notes.append("Trail surface may be slippery when wet.")

    if not notes:
        notes.append("Check local conditions and bring water and sun protection.")

    return notes


def present_trails(
    scored_trails: list[ScoredTrail],
    location: str = "",
    top_n: int = 3,
    enrichments: list[TrailEnrichment | None] | None = None,
    requested_difficulty: str = "",
) -> list[Trail]:
    """Convert scored trail candidates into the API response Trail model."""
    results: list[Trail] = []

    # Use the user's requested difficulty as fallback for untagged trails
    fallback_difficulty = requested_difficulty if requested_difficulty else "Moderate"

    for i, scored in enumerate(scored_trails[:top_n]):
        candidate = scored.candidate
        difficulty = _map_difficulty(candidate.sac_scale, fallback=fallback_difficulty)
        est_hours = _estimate_duration_hours(
            candidate.distance_km, candidate.elevation_gain_m
        )

        # Use AI-enriched text if available, otherwise fall back to templates
        enrichment = enrichments[i] if enrichments and i < len(enrichments) else None

        trail = Trail(
            id=candidate.source_id,
            name=candidate.name,
            location=location or f"{candidate.lat:.4f}, {candidate.lon:.4f}",
            distance=_format_distance(candidate.distance_km),
            elevation=_format_elevation(candidate.elevation_gain_m),
            duration=_format_duration(est_hours),
            difficulty=difficulty,
            image=_IMAGES_BY_DIFFICULTY.get(difficulty, _DEFAULT_IMAGE),
            description=(
                enrichment.description
                if enrichment and enrichment.description
                else f"A {difficulty.lower()} hiking trail near {location or 'your location'}."
            ),
            why_fits=(
                enrichment.why_fits
                if enrichment and enrichment.why_fits
                else _build_why_fits(scored, location)
            ),
            safety_notes=(
                enrichment.safety_notes
                if enrichment and enrichment.safety_notes
                else _build_safety_notes(candidate)
            ),
        )
        results.append(trail)

    return results
