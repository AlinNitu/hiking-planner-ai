import json
import logging

from openai import AsyncOpenAI

from app.config import settings
from app.models.hike import PlanRequest
from app.models.trail_candidate import ScoredTrail
from app.services.scorer import SAC_DIFFICULTY_MAP

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = """\
You are an expert hiking guide for an AI Hike Planner app.

You receive:
1. A list of trail candidates with structured metadata from OpenStreetMap
2. The user's preferences (structured fields + optional free-text description)

Your job:
- Select the 3 best trails from the candidates that match the user's intent
- Write a compelling description, a personalized why_fits, and safety notes for each
- If the user wrote free-text preferences, weigh those heavily in your selection

Rules:
- Only use facts from the provided metadata. Do not invent landmarks, waterfalls, lakes, or conditions that aren't in the data.
- If metadata is sparse, keep descriptions general rather than fabricating details.
- Prefer trails that are likely round-trip or loops over point-to-point traversals (look for clues in the name like "loop", "circuit", "rundweg", or start/end in the same area).
- Avoid recommending absurdly long trails that don't match the user's available time.
- Consider elevation gain when assessing difficulty — a 10km trail with 1500m gain is not "easy".
- Write in second person ("you'll find...", "the trail takes you...").
- Be concise: description 2-3 sentences, why_fits 1-2 sentences, safety_notes 2-3 bullet points.
"""

MAX_CANDIDATES_FOR_LLM = 15


def _build_candidate_data(scored: ScoredTrail, index: int) -> dict:
    c = scored.candidate
    difficulty = SAC_DIFFICULTY_MAP.get(c.sac_scale or "", "Unknown")
    return {
        "index": index,
        "name": c.name,
        "difficulty": difficulty,
        "sac_scale": c.sac_scale,
        "distance_km": c.distance_km,
        "elevation_gain_m": c.elevation_gain_m,
        "surface": c.surface,
        "deterministic_score": scored.score,
        "score_breakdown": scored.score_breakdown,
        "osm_tags": {
            k: v for k, v in c.tags.items()
            if k in (
                "natural", "waterway", "route", "network", "type",
                "description", "note", "wikipedia", "roundtrip",
                "ascent", "descent", "distance",
            )
        },
    }


def _build_user_prompt(
    scored_trails: list[ScoredTrail],
    request: PlanRequest,
) -> str:
    user_prefs: dict[str, str | list[str]] = {
        "location": request.location,
        "difficulty": request.difficulty,
        "duration": request.duration,
        "scenery_preferences": request.scenery,
    }
    if request.free_text:
        user_prefs["additional_preferences"] = request.free_text

    trails_data = [
        _build_candidate_data(s, i) for i, s in enumerate(scored_trails)
    ]

    payload = {
        "user_preferences": user_prefs,
        "candidates": trails_data,
    }

    return f"""\
The user is looking for hikes. Here are their preferences and {len(trails_data)} candidate trails.

Select the 3 best trails and provide descriptions for each.

{json.dumps(payload, indent=2, ensure_ascii=False)}

Respond with a JSON object in this exact format:
{{
  "selected": [
    {{
      "index": 0,
      "description": "2-3 sentence vivid description",
      "why_fits": "1-2 sentence personalized explanation of why this trail is a great match",
      "safety_notes": ["note 1", "note 2", "note 3"]
    }},
    {{
      "index": 5,
      "description": "...",
      "why_fits": "...",
      "safety_notes": ["..."]
    }},
    {{
      "index": 2,
      "description": "...",
      "why_fits": "...",
      "safety_notes": ["..."]
    }}
  ]
}}

The "index" must reference the candidate's index from the list above. Select exactly 3."""


class SelectedTrail:
    """A trail selected and described by the LLM."""

    def __init__(
        self,
        index: int,
        description: str,
        why_fits: str,
        safety_notes: list[str],
    ):
        self.index = index
        self.description = description
        self.why_fits = why_fits
        self.safety_notes = safety_notes


async def select_trails(
    scored_trails: list[ScoredTrail],
    request: PlanRequest,
) -> list[SelectedTrail] | None:
    """Ask the LLM to pick the best 3 trails from pre-filtered candidates.

    Returns a list of SelectedTrail or None if the LLM call fails.
    """
    if not settings.openai_api_key:
        logger.info("OpenAI API key not set, skipping AI selection")
        return None

    # Limit candidates sent to the LLM
    candidates_to_send = scored_trails[:MAX_CANDIDATES_FOR_LLM]

    client = AsyncOpenAI(api_key=settings.openai_api_key)

    try:
        response = await client.chat.completions.create(
            model=settings.openai_model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": _build_user_prompt(candidates_to_send, request)},
            ],
            temperature=0.7,
            max_tokens=2000,
            timeout=15.0,
        )

        content = response.choices[0].message.content
        if not content:
            logger.warning("OpenAI returned empty content")
            return None

        data = json.loads(content)
        selected: list[SelectedTrail] = []

        for item in data.get("selected", []):
            idx = item.get("index")
            if idx is not None and 0 <= idx < len(candidates_to_send):
                selected.append(SelectedTrail(
                    index=idx,
                    description=item.get("description", ""),
                    why_fits=item.get("why_fits", ""),
                    safety_notes=item.get("safety_notes", []),
                ))

        if not selected:
            logger.warning("OpenAI returned no valid selections")
            return None

        logger.info("AI selected %d trails from %d candidates", len(selected), len(candidates_to_send))
        return selected

    except Exception:
        logger.exception("AI trail selection failed")
        return None
