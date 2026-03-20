import asyncio
import logging

import httpx

logger = logging.getLogger(__name__)

BROUTER_URL = "https://brouter.de/brouter"


async def route_waypoints(
    waypoints: list[tuple[float, float]],
) -> list[list[float]] | None:
    """Route a list of (lat, lon) waypoints through BRouter's hiking profile.

    Returns a list of [lon, lat] coordinate pairs (GeoJSON order), or None if routing fails.
    """
    if len(waypoints) < 2:
        return None

    # BRouter expects lon,lat pairs separated by |
    lonlats = "|".join(f"{lon},{lat}" for lat, lon in waypoints)

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(BROUTER_URL, params={
                "lonlats": lonlats,
                "profile": "hiking-mountain",
                "alternativeidx": "0",
                "format": "geojson",
            })
            resp.raise_for_status()

        data = resp.json()
        features = data.get("features", [])
        if not features:
            logger.warning("BRouter returned no features")
            return None

        coordinates = features[0].get("geometry", {}).get("coordinates", [])
        if not coordinates:
            return None

        # BRouter returns [lon, lat, elevation] — keep just [lon, lat] for consistency
        result = [[c[0], c[1]] for c in coordinates]

        logger.info("BRouter returned hiking route with %d points", len(result))
        return result

    except Exception:
        logger.exception("BRouter routing failed")
        return None


async def route_multiple(
    trails_waypoints: list[list[tuple[float, float]]],
) -> list[list[list[float]] | None]:
    """Route multiple trails in parallel. Returns a list parallel to input."""
    tasks = [route_waypoints(wps) for wps in trails_waypoints]
    return await asyncio.gather(*tasks)
