from app.models.trail_candidate import ScoredTrail, TrailCandidate

# OSM sac_scale → our difficulty levels
SAC_DIFFICULTY_MAP: dict[str, str] = {
    "hiking": "Easy",
    "mountain_hiking": "Moderate",
    "demanding_mountain_hiking": "Challenging",
    "alpine_hiking": "Challenging",
    "demanding_alpine_hiking": "Challenging",
    "difficult_alpine_hiking": "Challenging",
}

# Duration form values → approximate hour ranges
DURATION_RANGES: dict[str, tuple[float, float]] = {
    "2h": (0, 2.5),
    "4h": (2.5, 4.5),
    "6h": (4.5, 7.0),
    "full": (6.0, 24.0),
}

# Hard max distance caps per duration (km) — eliminates absurdly long trails
MAX_DISTANCE_KM: dict[str, float] = {
    "2h": 10.0,
    "4h": 18.0,
    "6h": 25.0,
    "full": 35.0,
}

# OSM tags → scenery categories
SCENERY_TAG_MAP: dict[str, list[str]] = {
    "Lakes": [("natural", "water"), ("natural", "lake")],
    "Waterfalls": [("waterway", "waterfall")],
    "Forest": [("natural", "wood"), ("natural", "tree")],
    "Mountain views": [("natural", "peak"), ("natural", "ridge")],
    "Wildlife": [("natural", "wildlife")],
}

# Average hiking speed for duration estimation (km/h on flat)
BASE_SPEED_KMH = 4.0
# Extra time per 100m elevation gain (minutes)
ELEVATION_PENALTY_MIN_PER_100M = 15.0


def _estimate_duration_hours(
    distance_km: float | None, elevation_gain_m: float | None
) -> float | None:
    """Estimate hiking duration from distance and elevation gain."""
    if distance_km is None:
        return None
    hours = distance_km / BASE_SPEED_KMH
    if elevation_gain_m:
        hours += (elevation_gain_m / 100.0) * (ELEVATION_PENALTY_MIN_PER_100M / 60.0)
    return round(hours, 1)


def _score_difficulty(candidate: TrailCandidate, target_difficulty: str) -> float:
    """Score 0.0–1.0 for difficulty match."""
    if not target_difficulty or not candidate.sac_scale:
        return 0.5  # neutral if unknown

    mapped = SAC_DIFFICULTY_MAP.get(candidate.sac_scale, "")
    if mapped.lower() == target_difficulty.lower():
        return 1.0
    return 0.2


def _score_duration(candidate: TrailCandidate, target_duration: str) -> float:
    """Score 0.0–1.0 for duration fit."""
    if not target_duration or target_duration not in DURATION_RANGES:
        return 0.5

    estimated = _estimate_duration_hours(
        candidate.distance_km, candidate.elevation_gain_m
    )
    if estimated is None:
        return 0.3  # slight penalty for unknown

    lo, hi = DURATION_RANGES[target_duration]
    if lo <= estimated <= hi:
        return 1.0
    # Partial credit for close matches
    if estimated < lo:
        return max(0.1, 1.0 - (lo - estimated) / lo)
    return max(0.1, 1.0 - (estimated - hi) / hi)


def _score_scenery(candidate: TrailCandidate, target_scenery: list[str]) -> float:
    """Score 0.0–1.0 for scenery tag overlap."""
    if not target_scenery:
        return 0.5

    matched = 0
    for scenery_name in target_scenery:
        tag_pairs = SCENERY_TAG_MAP.get(scenery_name, [])
        for key, value in tag_pairs:
            if candidate.tags.get(key) == value:
                matched += 1
                break

    return matched / len(target_scenery) if target_scenery else 0.5


def _score_completeness(candidate: TrailCandidate) -> float:
    """Bonus score for trails with more metadata."""
    points = 0.0
    if candidate.distance_km is not None:
        points += 0.25
    if candidate.elevation_gain_m is not None:
        points += 0.25
    if candidate.sac_scale is not None:
        points += 0.25
    if candidate.surface is not None:
        points += 0.25
    return points


def _get_difficulty(candidate: TrailCandidate) -> str | None:
    """Map a candidate's sac_scale to our difficulty level, or None if unknown."""
    if candidate.sac_scale is None:
        return None
    return SAC_DIFFICULTY_MAP.get(candidate.sac_scale)


def score_candidates(
    candidates: list[TrailCandidate],
    difficulty: str = "",
    duration: str = "",
    scenery: list[str] | None = None,
) -> list[ScoredTrail]:
    """Score and rank trail candidates. Returns all candidates sorted by score."""
    scenery = scenery or []

    # Hard-filter by difficulty: exclude trails that are tagged with a different level.
    # Trails with unknown difficulty (no sac_scale) are kept as fallbacks.
    if difficulty:
        target = difficulty.lower()
        filtered: list[TrailCandidate] = []
        for c in candidates:
            mapped = _get_difficulty(c)
            if mapped is None or mapped.lower() == target:
                filtered.append(c)
        if len(filtered) >= 1:
            candidates = filtered

    # Hard-filter by max distance: remove trails that are too long for the time budget.
    # Trails with unknown distance are kept (they'll be enriched or penalized later).
    if duration and duration in MAX_DISTANCE_KM:
        max_km = MAX_DISTANCE_KM[duration]
        filtered = [
            c for c in candidates
            if c.distance_km is None or c.distance_km <= max_km
        ]
        if len(filtered) >= 1:
            candidates = filtered

    scored: list[ScoredTrail] = []
    for candidate in candidates:
        breakdown = {
            "difficulty": _score_difficulty(candidate, difficulty),
            "duration": _score_duration(candidate, duration),
            "scenery": _score_scenery(candidate, scenery),
            "completeness": _score_completeness(candidate),
        }

        # Weighted composite: difficulty and duration matter most
        composite = (
            breakdown["difficulty"] * 0.35
            + breakdown["duration"] * 0.30
            + breakdown["scenery"] * 0.20
            + breakdown["completeness"] * 0.15
        )

        scored.append(
            ScoredTrail(
                candidate=candidate,
                score=round(composite, 3),
                score_breakdown=breakdown,
            )
        )

    scored.sort(key=lambda s: s.score, reverse=True)
    return scored
