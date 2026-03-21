import asyncio
import logging
import re

import httpx

logger = logging.getLogger(__name__)

COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php"
_HEADERS = {"User-Agent": "HikingPlannerAI/0.1 (development; hiking-planner@example.com)"}


class TrailPhoto:
    """A photo from Wikimedia Commons."""

    def __init__(self, url: str, attribution: str):
        self.url = url
        self.attribution = attribution


_LANDSCAPE_HINTS = [
    "mountain", "peak", "varf", "vârf", "munte", "munți",
    "cabana", "refuge", "hut", "ridge", "trail", "hike",
    "panoram", "landscape", "view", "summit", "lake", "lac",
    "waterfall", "cascad", "forest", "valley", "vale",
    "bucegi", "baiului", "fagaras", "făgăraș", "carpat",
    "postavaru", "postăvaru", "piatra", "clăbucet",
]


async def _search_commons(query: str, require_landscape: bool = False) -> TrailPhoto | None:
    """Search Wikimedia Commons for an image matching the query."""
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": "6",  # File namespace
        "gsrlimit": "5",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|size",
        "iiurlwidth": "1200",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(COMMONS_API_URL, params=params, headers=_HEADERS)
            resp.raise_for_status()

        data = resp.json()
        pages = data.get("query", {}).get("pages", {})
        if not pages:
            return None

        for page in pages.values():
            imageinfo = page.get("imageinfo", [])
            if not imageinfo:
                continue

            info = imageinfo[0]
            thumb_url = info.get("thumburl") or info.get("url", "")
            if not thumb_url:
                continue

            # Only accept common photo formats
            title = page.get("title", "").lower()
            if not any(title.endswith(ext) for ext in [".jpg", ".jpeg", ".png", ".webp"]):
                continue

            # Skip non-landscape content
            skip_words = [
                "logo", "icon", "flag", "coat of arms", "wappen",
                "newspaper", "document", "page", "scan", "stamp",
                "map", "chart", "diagram", "table", "signature",
                "cover", "poster", "advertisement", "label",
                "briefing", "press", "conference", "meeting",
                "portrait", "bust", "statue", "monument",
                "book", "manuscript", "letter", "text",
                "cariera", "quarry", "mine", "factory", "industrial",
                "street", "road", "highway", "building",
                "election", "vote", "politic", "parliament",
                # Maps and geographic diagrams
                "harta", "hartă", "map of", "physical map", "topographic",
                "administrative", "relief map", "geologic",
                "romania", "europe", "continent",
                # Non-photo content
                "screenshot", "screen shot", "infographic",
                "plan ", "planu", "schema", "layout",
                "certificate", "diploma", "award",
                "menu", "timetable", "schedule",
                "emblem", "seal", "crest", "blazon",
            ]
            if any(skip in title for skip in skip_words):
                continue

            # Also check description/categories for skip words
            metadata = info.get("extmetadata", {})
            description = metadata.get("ImageDescription", {}).get("value", "").lower()
            categories = metadata.get("Categories", {}).get("value", "").lower()
            combined_meta = f"{description} {categories}"
            map_indicators = ["map of", "harta", "hartă", "physical map", "topographic map",
                              "administrative map", "category:maps", "maps of romania",
                              "maps of europe"]
            if any(ind in combined_meta for ind in map_indicators):
                continue

            # Optionally require landscape/nature keywords in the title
            if require_landscape:
                if not any(hint in title for hint in _LANDSCAPE_HINTS):
                    continue

            # Skip portrait-oriented images (likely headshots, not landscapes)
            width = info.get("width", 0)
            height = info.get("height", 0)
            if width > 0 and height > 0 and height > width:
                continue
            artist = metadata.get("Artist", {}).get("value", "")
            license_name = metadata.get("LicenseShortName", {}).get("value", "")

            artist_clean = re.sub(r"<[^>]+>", "", artist).strip() if artist else "Unknown"
            if len(artist_clean) > 60:
                artist_clean = artist_clean[:57] + "..."

            attribution = f"{artist_clean} / Wikimedia Commons"
            if license_name:
                attribution += f" / {license_name}"

            logger.info("Commons found '%s' for query '%s'", page.get("title", ""), query)
            return TrailPhoto(url=thumb_url, attribution=attribution)

    except Exception:
        logger.debug("Wikimedia Commons search failed for '%s'", query)

    return None


def _strip_elevation(name: str) -> str:
    return re.sub(r"\s*\([^)]*\d+\s*m\)", "", name).strip()


async def fetch_trail_photo(
    destination_name: str,
    mountain_range: str = "",
) -> TrailPhoto | None:
    """Fetch a photo for a trail with zoom-out fallback.

    1. Destination name
    2. Destination + mountain range
    3. Mountain range alone
    4. Mountain range + hiking
    5. None → placeholder
    """
    core = _strip_elevation(destination_name).split(",")[0].strip()
    # Remove common prefixes for broader search
    core_short = core
    for prefix in ["Vârful ", "Cabana ", "Refugiul ", "Lacul ", "Cascada "]:
        if core_short.startswith(prefix):
            core_short = core_short[len(prefix):]
            break

    range_short = ""
    if mountain_range:
        range_short = mountain_range.replace("Munții ", "").replace("Mountains ", "").strip()

    # Search chain — strict landscape filter first, then broader fallback
    # Phase 1: destination-specific searches (require landscape keywords to avoid people/documents)
    strict_searches = [core]
    if core_short != core:
        strict_searches.append(core_short)
    if range_short:
        strict_searches.append(f"{core_short} {range_short}")

    for query in strict_searches:
        result = await _search_commons(query, require_landscape=True)
        if result:
            return result

    # Phase 2: mountain range fallback (no landscape filter needed — range names are already landscape)
    if range_short:
        result = await _search_commons(range_short)
        if result:
            return result
        result = await _search_commons(f"{mountain_range} hiking")
        if result:
            return result

    logger.info("No photo found for '%s' (range: '%s')", destination_name, mountain_range)
    return None


async def fetch_photos_batch(
    trails: list[tuple[str, str]],
) -> list[TrailPhoto | None]:
    """Fetch photos for multiple trails in parallel.

    Input: list of (destination_name, mountain_range) tuples.
    """
    tasks = [fetch_trail_photo(dest, mrange) for dest, mrange in trails]
    return await asyncio.gather(*tasks)
