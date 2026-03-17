import httpx

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"


class GeocodingError(Exception):
    """Raised when geocoding fails or returns no results."""


async def geocode(location: str) -> tuple[float, float]:
    """Geocode a location string to (lat, lon) using Nominatim.

    Raises GeocodingError if no results are found.
    """
    params = {
        "q": location,
        "format": "json",
        "limit": 1,
    }
    headers = {
        "User-Agent": "HikingPlannerAI/0.1 (development)",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(NOMINATIM_URL, params=params, headers=headers)
        resp.raise_for_status()

    results = resp.json()
    if not results:
        raise GeocodingError(f"Could not find location: {location}")

    lat = float(results[0]["lat"])
    lon = float(results[0]["lon"])
    return lat, lon
