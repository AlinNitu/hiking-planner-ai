import asyncio
import logging

import httpx

logger = logging.getLogger(__name__)

OSRM_BASE_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/foot"


async def route_waypoints(
    waypoints: list[tuple[float, float]],
) -> list[list[float]] | None:
    """Route a list of (lat, lon) waypoints through OSRM and return a detailed polyline.

    Returns a list of [lon, lat] coordinate pairs (GeoJSON order), or None if routing fails.
    """
    if len(waypoints) < 2:
        return None

    # OSRM expects coordinates as lon,lat pairs separated by semicolons
    coords_str = ";".join(f"{lon},{lat}" for lat, lon in waypoints)
    url = f"{OSRM_BASE_URL}/{coords_str}"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params={
                "overview": "full",
                "geometries": "geojson",
            })
            resp.raise_for_status()

        data = resp.json()
        if data.get("code") != "Ok":
            logger.warning("OSRM returned non-Ok code: %s", data.get("code"))
            return None

        routes = data.get("routes", [])
        if not routes:
            return None

        coordinates = routes[0].get("geometry", {}).get("coordinates", [])
        if not coordinates:
            return None

        logger.info("OSRM returned route with %d points", len(coordinates))
        return coordinates

    except Exception:
        logger.exception("OSRM routing failed")
        return None


async def route_multiple(
    trails_waypoints: list[list[tuple[float, float]]],
) -> list[list[list[float]] | None]:
    """Route multiple trails in parallel. Returns a list parallel to input."""
    tasks = [route_waypoints(wps) for wps in trails_waypoints]
    return await asyncio.gather(*tasks)
