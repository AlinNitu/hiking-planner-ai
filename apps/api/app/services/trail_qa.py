import json
import logging

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = """\
You are a knowledgeable hiking guide answering questions about a specific trail.

You receive:
1. Full trail details (name, description, difficulty, distance, elevation, practical tips, safety notes, segments, transport options)
2. Previous Q&A history from this conversation
3. A new question from the user

Rules:
- Focus on this specific trail and its surrounding area. Do not recommend completely different trails.
- Use your FULL geographic and hiking knowledge — not just the trail summary provided. If you know about cable cars, mountain huts, transport options, local wildlife, weather patterns, alternative routes, or interesting facts about this area, include them.
- Match answer length to question complexity. Simple questions ("Is there parking?") get 1-2 sentences. Detailed planning questions ("How can I shorten this hike?") get structured answers with options and practical details.
- Be specific and practical. Instead of "bring water", say "no water sources after the forest section — bring at least 2L".
- If you're genuinely unsure about something, say so — but don't be overly cautious. Share what you know.
- Match the language of the user's question.
- If the question is unrelated to hiking or this trail, politely redirect.
"""


async def answer_trail_question(
    trail_context: dict,
    question: str,
    history: list[dict],
) -> str:
    """Answer a user's question about a specific trail.

    Args:
        trail_context: Trail data (name, description, tips, etc.)
        question: The user's question
        history: Previous Q&A pairs [{"question": "...", "answer": "..."}, ...]

    Returns:
        The answer string, or a fallback message on failure.
    """
    if not settings.openai_api_key:
        return "Sorry, the AI assistant is not available right now."

    messages = [
        {"role": "system", "content": _SYSTEM_PROMPT},
        {"role": "user", "content": f"Trail details:\n{json.dumps(trail_context, indent=2, ensure_ascii=False)}"},
    ]

    # Add conversation history
    for entry in history:
        messages.append({"role": "user", "content": entry["question"]})
        messages.append({"role": "assistant", "content": entry["answer"]})

    # Add the new question
    messages.append({"role": "user", "content": question})

    client = AsyncOpenAI(api_key=settings.openai_api_key)

    try:
        response = await client.chat.completions.create(
            model=settings.openai_model,
            messages=messages,
            temperature=0.7,
            max_completion_tokens=1500,
            timeout=20.0,
        )

        content = response.choices[0].message.content
        if not content:
            return "Sorry, I couldn't generate an answer. Please try again."

        return content.strip()

    except Exception:
        logger.exception("Trail Q&A failed")
        return "Sorry, something went wrong. Please try again."