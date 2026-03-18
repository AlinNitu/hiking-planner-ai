import json
import logging

from openai import AsyncOpenAI

from app.config import settings
from app.models.hike import PlanRequest
from app.models.trail_candidate import ScoredTrail
from app.services.scorer import SAC_DIFFICULTY_MAP

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = """\
You are a hiking trail copywriter for an AI Hike Planner app.
You receive structured metadata about hiking trails and the user's preferences.
Your job is to write compelling, accurate descriptions for each trail.

Rules:
- Only use facts from the provided metadata. Do not invent landmarks, conditions, or features.
- Keep descriptions vivid but honest. If data is missing, be general rather than fabricating.
- Write in second person ("you'll find...", "the trail takes you...").
- Be concise: description 2-3 sentences, why_fits 1-2 sentences, safety_notes 2-3 bullet points.
"""


def _build_user_prompt(
    scored_trails: list[ScoredTrail],
    request: PlanRequest,
) -> str:
    user_prefs = {
        "location": request.location,
        "difficulty": request.difficulty,
        "duration": request.duration,
        "scenery_preferences": request.scenery,
    }

    trails_data = []
    for i, scored in enumerate(scored_trails):
        c = scored.candidate
        difficulty = SAC_DIFFICULTY_MAP.get(c.sac_scale or "", "Moderate")
        trails_data.append({
            "index": i,
            "name": c.name,
            "difficulty": difficulty,
            "distance_km": c.distance_km,
            "elevation_gain_m": c.elevation_gain_m,
            "surface": c.surface,
            "sac_scale": c.sac_scale,
            "score": scored.score,
            "score_breakdown": scored.score_breakdown,
            "osm_tags_subset": {
                k: v for k, v in c.tags.items()
                if k in ("natural", "waterway", "route", "network", "description", "note", "wikipedia")
            },
        })

    payload = {
        "user_preferences": user_prefs,
        "trails": trails_data,
    }

    return f"""\
Here are the user's preferences and {len(trails_data)} trails to describe.

{json.dumps(payload, indent=2)}

Respond with a JSON object in this exact format:
{{
  "trails": [
    {{
      "index": 0,
      "description": "2-3 sentence vivid description of the trail",
      "why_fits": "1-2 sentence explanation of why this trail matches the user's preferences",
      "safety_notes": ["note 1", "note 2", "note 3"]
    }}
  ]
}}"""


class TrailEnrichment:
    """Enriched text for a single trail from OpenAI."""

    def __init__(self, description: str, why_fits: str, safety_notes: list[str]):
        self.description = description
        self.why_fits = why_fits
        self.safety_notes = safety_notes


async def enrich_trails(
    scored_trails: list[ScoredTrail],
    request: PlanRequest,
) -> list[TrailEnrichment | None]:
    """Call OpenAI to generate descriptions for scored trails.

    Returns a list parallel to scored_trails. Each element is a TrailEnrichment
    or None if enrichment failed for that trail.
    """
    if not settings.openai_api_key:
        logger.info("OpenAI API key not set, skipping enrichment")
        return [None] * len(scored_trails)

    client = AsyncOpenAI(api_key=settings.openai_api_key)

    try:
        response = await client.chat.completions.create(
            model=settings.openai_model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": _build_user_prompt(scored_trails, request)},
            ],
            temperature=0.7,
            max_tokens=1500,
            timeout=10.0,
        )

        content = response.choices[0].message.content
        if not content:
            logger.warning("OpenAI returned empty content")
            return [None] * len(scored_trails)

        data = json.loads(content)
        enrichments: list[TrailEnrichment | None] = [None] * len(scored_trails)

        for trail_data in data.get("trails", []):
            idx = trail_data.get("index")
            if idx is not None and 0 <= idx < len(scored_trails):
                enrichments[idx] = TrailEnrichment(
                    description=trail_data.get("description", ""),
                    why_fits=trail_data.get("why_fits", ""),
                    safety_notes=trail_data.get("safety_notes", []),
                )

        logger.info(
            "OpenAI enrichment succeeded: %d/%d trails enriched",
            sum(1 for e in enrichments if e is not None),
            len(scored_trails),
        )
        return enrichments

    except Exception:
        logger.exception("OpenAI enrichment failed")
        return [None] * len(scored_trails)
