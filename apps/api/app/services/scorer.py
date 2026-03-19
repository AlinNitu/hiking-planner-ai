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

# Hard max distance caps per duration (km)
MAX_DISTANCE_KM: dict[str, float] = {
    "2h": 10.0,
    "4h": 18.0,
    "6h": 25.0,
    "full": 35.0,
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
    if not target_difficulty or not candidate.sac_scale:
        return 0.5
    mapped = SAC_DIFFICULTY_MAP.get(candidate.sac_scale, "")
    if mapped.lower() == target_difficulty.lower():
        return 1.0
    return 0.2


def _score_duration(candidate: TrailCandidate, target_duration: str) -> float:
    if not target_duration or target_duration not in DURATION_RANGES:
        return 0.5
    estimated = _estimate_duration_hours(candidate.distance_km, candidate.elevation_gain_m)
    if estimated is None:
        return 0.3
    lo, hi = DURATION_RANGES[target_duration]
    if lo <= estimated <= hi:
        return 1.0
    if estimated < lo:
        return max(0.1, 1.0 - (lo - estimated) / lo)
    return max(0.1, 1.0 - (estimated - hi) / hi)


def _score_completeness(candidate: TrailCandidate) -> float:
    points = 0.0
    if candidate.distance_km is not None:
        points += 0.33
    if candidate.elevation_gain_m is not None:
        points += 0.33
    if candidate.sac_scale is not None:
        points += 0.34
    return points


def _get_difficulty(candidate: TrailCandidate) -> str | None:
    if candidate.sac_scale is None:
        return None
    return SAC_DIFFICULTY_MAP.get(candidate.sac_scale)


def score_candidates(
    candidates: list[TrailCandidate],
    difficulty: str = "",
    duration: str = "",
) -> list[ScoredTrail]:
    """Score and rank trail candidates for the OSM fallback pipeline."""

    # Hard-filter by difficulty
    if difficulty:
        target = difficulty.lower()
        filtered = [
            c for c in candidates
            if _get_difficulty(c) is None or (_get_difficulty(c) or "").lower() == target
        ]
        if filtered:
            candidates = filtered

    # Hard-filter by max distance
    if duration and duration in MAX_DISTANCE_KM:
        max_km = MAX_DISTANCE_KM[duration]
        filtered = [
            c for c in candidates
            if c.distance_km is None or c.distance_km <= max_km
        ]
        if filtered:
            candidates = filtered

    scored: list[ScoredTrail] = []
    for candidate in candidates:
        breakdown = {
            "difficulty": _score_difficulty(candidate, difficulty),
            "duration": _score_duration(candidate, duration),
            "completeness": _score_completeness(candidate),
        }

        composite = (
            breakdown["difficulty"] * 0.40
            + breakdown["duration"] * 0.40
            + breakdown["completeness"] * 0.20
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
