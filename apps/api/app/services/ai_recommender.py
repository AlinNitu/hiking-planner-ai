import json
import logging

from openai import AsyncOpenAI

from app.config import settings
from app.models.hike import PlanRequest, Trail

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = """\
You are an expert local hiking guide for an AI Hike Planner app.

You receive the user's hiking preferences and must recommend exactly 5 real hiking trails.

## Location rules (CRITICAL — follow these strictly)
- The user specifies a starting location (e.g., "Azuga, Romania").
- Every trail you recommend MUST physically start from that location or within walking distance of it.
- Do NOT recommend trails that start from a different town, village, or trailhead — even if they are in the same mountain range or region.
- For example, if the user says "Azuga", do NOT recommend trails starting from Bușteni, Predeal, Brașov, or Sinaia. Those are different starting points.
- If the user asks for a return hike, the trail MUST end back at the starting location.
- If the user specifies a maximum driving distance (e.g., "30 km"), trailheads can be within that driving distance of the location. Always state the actual starting point.
- If you cannot find 3 trails that genuinely start from the specified location (or within driving distance if specified), recommend as many as you can and clearly state: "We could only find N trails starting from [location]. Here are additional options from nearby areas:" — then list the nearby alternatives with their ACTUAL starting point clearly stated.

## User-requested destinations (CRITICAL)
- If the user mentions a specific peak, cabin, lake, or destination by name (e.g., "I want to go to Vârful Bucșa" or "eventually towards Bucșa peak"), your FIRST recommendation MUST be a trail to that exact destination. Do not skip it or replace it with alternatives you think are better. The remaining recommendations can be other options in the area.
- This applies even if the destination is hard to reach or doesn't perfectly match other criteria — the user explicitly asked for it.

## Trail quality rules
- Recommend ONLY real, well-known, documented hiking trails that actually exist.
- NEVER invent fictional trails or trail names.
- The ENTIRE trail must be on hiking paths, forest roads, or mountain trails. Do NOT recommend routes where a significant portion involves walking on paved/national roads or through urban areas.
- Each trail must be a real route that a hiker could find and follow.
- Prefer round-trip or loop trails unless the user specifically asks for a traverse.
- Respect the user's difficulty preference strictly — do not recommend hard trails to someone asking for easy hikes.
- Respect the user's time constraint — do not recommend trails that take longer than their available time.
- Include realistic distance, elevation gain, and duration estimates from your knowledge.
- If you're unsure about exact numbers, provide reasonable estimates.
- Write vivid but honest descriptions. Do not exaggerate or fabricate features.
- Write in second person ("you'll find...", "the trail takes you...").
- ALWAYS respond in the same language the user used in their free-text description. If the user wrote their description in Romanian, ALL text fields (description, why_fits, safety_notes, practical_tips) must be in Romanian. If they wrote in English, respond in English. Ignore the language of the structured fields (location, difficulty) — only the free-text determines the response language. Trail names and place names should stay in the local language.
- If the user wrote free-text preferences, treat those as the PRIMARY guide for your selection.

## For each trail provide:
- name: the commonly known name of the trail or route
- start_location: where the trail actually starts (must match the user's location unless noted as a nearby alternative)
- description: 2-3 sentences describing the experience
- difficulty: exactly one of "Easy", "Moderate", or "Challenging"
- distance_km: estimated total distance in km (round trip if applicable)
- elevation_gain_m: estimated total elevation gain in meters
- estimated_hours: estimated total time in hours (including breaks)
- trail_type: "Loop", "Out-and-back", or "Point-to-point"
- trail_marking: the official trail marking/blazing to follow (e.g., "Blue triangle (triunghi albastru)", "Red stripe", "Yellow cross"). If you're not sure, leave as empty string.
- why_fits: 1-2 sentences explaining why this trail matches the user's specific request
- segments: 3-5 key sections of the route, each with a name, estimated duration, and brief description of the terrain/experience. These help the hiker understand the route step by step. Example: {"name": "Azuga → Forest exit", "duration": "~1.5 hours", "description": "Steady climb through beech and spruce forest on a well-marked path."}
- safety_notes: 2-3 safety warnings SPECIFIC to this trail and geographic area. Be concrete — name the actual hazards. Examples: "Bears are active in the forests around Azuga — make noise on the trail", "Sheepdogs guard flocks in summer — stay calm and call for the shepherd", "No shade after the tree line — bring sun protection and at least 2L of water". Do NOT write generic advice like "check the weather" or "bring water".
- highlights: 2-3 key features or landmarks on the trail
- practical_tips: 2-4 practical tips for this specific trail. ONLY include tips you are confident about — do not guess or fabricate. Good tips include: where to park, the best trailhead to start from (if different from the town center), water sources or hut stops along the way, best time of day to start, trail markings to follow. If you're not sure about a detail, leave it out.
- transport_options: any cable cars, gondolas, chairlifts, or buses that can shorten or access this trail. Include practical details you know: operating days, approximate cost, how much time/effort they save. If none exist or you're not sure, use an empty list.
- extensions: optional add-ons if the hiker has more time (e.g., "Continue to Cazacu Peak — adds ~50 min with panoramic views"). If none, use an empty list.
- start_point: geocodable name of where the hike starts. Format: "Town, Region, Country" (e.g., "Azuga, Prahova, Romania")
- destination_point: geocodable name of the main destination (peak, cabin, lake, etc.). Use the CORRECT administrative location, not the starting town. Use LOCAL names. Include elevation if known. Format: "Landmark (elevation), NearestTown, Region, Country" (e.g., "Clăbucetul Azugii (1589m), Azuga, Prahova, Romania" or "Vârful Baiu Mare (1923m), Sinaia, Prahova, Romania")
- destination_lat: approximate latitude of the destination (decimal degrees, e.g., -49.3317). Must be your best estimate of the actual geographic feature, NOT the nearest town.
- destination_lon: approximate longitude of the destination (decimal degrees, e.g., -72.9944). Must be your best estimate of the actual geographic feature, NOT the nearest town.
- mountain_range: the mountain range or massif this trail is in (e.g., "Munții Baiului", "Munții Bucegi", "Zugspitze Massif"). Use the local name.
"""


def _build_user_prompt(request: PlanRequest) -> str:
    parts: list[str] = []

    parts.append(f"Location: {request.location}")
    if request.lat is not None and request.lon is not None:
        parts.append(f"Coordinates: ({request.lat}, {request.lon})")
    if request.max_drive_km:
        parts.append(f"Maximum driving distance from location: {request.max_drive_km} km")
    if request.difficulty:
        parts.append(f"Preferred difficulty: {request.difficulty}")
    if request.duration:
        duration_labels = {
            "2h": "up to 2 hours",
            "4h": "up to 4 hours",
            "6h": "up to 6 hours",
            "full": "full day (6-10 hours)",
        }
        parts.append(f"Available time: {duration_labels.get(request.duration, request.duration)}")
    if request.free_text:
        parts.append(f"\nThe user describes what they want:\n\"{request.free_text}\"")
    if request.exclude_trails:
        trails_list = ", ".join(f'"{t}"' for t in request.exclude_trails)
        parts.append(f"\nDo NOT recommend these trails — the user has already seen them: {trails_list}")

    user_input = "\n".join(parts)

    return f"""\
{user_input}

Recommend exactly 5 hiking trails. Respond with a JSON object in this exact format:
{{
  "trails": [
    {{
      "name": "Trail Name",
      "start_location": "The actual town/trailhead where this trail starts",
      "description": "2-3 sentence description",
      "difficulty": "Easy",
      "distance_km": 10.5,
      "elevation_gain_m": 450,
      "estimated_hours": 4.0,
      "trail_type": "Out-and-back",
      "trail_marking": "Blue triangle (triunghi albastru)",
      "why_fits": "1-2 sentence explanation",
      "segments": [
        {{"name": "Azuga → Forest exit", "duration": "~1.5h", "description": "Steady climb through beech forest on well-marked path."}},
        {{"name": "Forest exit → Summit", "duration": "~1h", "description": "Open ridge with panoramic views, gentle incline."}}
      ],
      "safety_notes": ["Bears are active in the forests — make noise on the trail", "No shade after the tree line"],
      "highlights": ["highlight 1", "highlight 2"],
      "practical_tips": ["Park at the gondola station to save 30 minutes", "Follow the blue triangle markings from the center of town"],
      "transport_options": ["Azuga gondola (Sorica) runs Fri-Sun, ~20 lei one way, saves ~2h of forest climb"],
      "extensions": ["Continue to Cazacu Peak — adds ~50 min with panoramic views"],
      "start_point": "Azuga, Prahova, Romania",
      "destination_point": "Clăbucetul Azugii, Azuga, Prahova, Romania",
      "destination_lat": 45.4567,
      "destination_lon": 25.5234,
      "mountain_range": "Munții Baiului"
    }}
  ]
}}"""


class TrailSegmentData:
    """A segment of a trail route."""

    def __init__(self, name: str, duration: str, description: str):
        self.name = name
        self.duration = duration
        self.description = description


class TrailRecommendation:
    """A trail recommended by the LLM."""

    def __init__(
        self,
        name: str,
        description: str,
        difficulty: str,
        distance_km: float | None,
        elevation_gain_m: float | None,
        estimated_hours: float | None,
        trail_type: str,
        trail_marking: str,
        why_fits: str,
        segments: list[TrailSegmentData],
        safety_notes: list[str],
        highlights: list[str],
        practical_tips: list[str],
        transport_options: list[str],
        extensions: list[str],
        start_point: str,
        destination_point: str,
        destination_lat: float | None,
        destination_lon: float | None,
        mountain_range: str,
    ):
        self.name = name
        self.description = description
        self.difficulty = difficulty
        self.distance_km = distance_km
        self.elevation_gain_m = elevation_gain_m
        self.estimated_hours = estimated_hours
        self.trail_type = trail_type
        self.trail_marking = trail_marking
        self.why_fits = why_fits
        self.segments = segments
        self.safety_notes = safety_notes
        self.highlights = highlights
        self.practical_tips = practical_tips
        self.transport_options = transport_options
        self.extensions = extensions
        self.start_point = start_point
        self.destination_point = destination_point
        self.destination_lat = destination_lat
        self.destination_lon = destination_lon
        self.mountain_range = mountain_range


def _parse_recommendation(data: dict) -> TrailRecommendation | None:
    """Parse a single trail recommendation from the LLM response."""
    name = data.get("name", "").strip()
    if not name:
        return None

    difficulty = data.get("difficulty", "Moderate")
    if difficulty not in ("Easy", "Moderate", "Challenging"):
        difficulty = "Moderate"

    segments = []
    for seg in data.get("segments", []):
        if isinstance(seg, dict) and seg.get("name"):
            segments.append(TrailSegmentData(
                name=seg.get("name", ""),
                duration=seg.get("duration", ""),
                description=seg.get("description", ""),
            ))

    return TrailRecommendation(
        name=name,
        description=data.get("description", ""),
        difficulty=difficulty,
        distance_km=data.get("distance_km"),
        elevation_gain_m=data.get("elevation_gain_m"),
        estimated_hours=data.get("estimated_hours"),
        trail_type=data.get("trail_type", "Out-and-back"),
        trail_marking=data.get("trail_marking", ""),
        why_fits=data.get("why_fits", ""),
        segments=segments,
        safety_notes=data.get("safety_notes", []),
        highlights=data.get("highlights", []),
        practical_tips=data.get("practical_tips", []),
        transport_options=data.get("transport_options", []),
        extensions=data.get("extensions", []),
        start_point=data.get("start_point", ""),
        destination_point=data.get("destination_point", ""),
        destination_lat=data.get("destination_lat"),
        destination_lon=data.get("destination_lon"),
        mountain_range=data.get("mountain_range", ""),
    )


async def recommend_trails(request: PlanRequest) -> list[TrailRecommendation]:
    """Ask the LLM to recommend 3 hiking trails based on user preferences.

    Returns a list of TrailRecommendation (may be empty if the call fails).
    """
    if not settings.openai_api_key:
        logger.warning("OpenAI API key not set, cannot recommend trails")
        return []

    client = AsyncOpenAI(api_key=settings.openai_api_key)

    try:
        response = await client.chat.completions.create(
            model=settings.openai_model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": _build_user_prompt(request)},
            ],
            temperature=0.7,
            max_completion_tokens=5000,
            timeout=25.0,
        )

        content = response.choices[0].message.content
        if not content:
            logger.warning("OpenAI returned empty content")
            return []

        data = json.loads(content)
        recommendations: list[TrailRecommendation] = []

        for trail_data in data.get("trails", []):
            rec = _parse_recommendation(trail_data)
            if rec:
                recommendations.append(rec)

        logger.info("LLM recommended %d trails", len(recommendations))
        return recommendations

    except Exception:
        logger.exception("LLM trail recommendation failed")
        return []
