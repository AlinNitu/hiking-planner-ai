from abc import ABC, abstractmethod

from app.models.trail_candidate import TrailCandidate


class TrailProvider(ABC):
    """Abstract interface for trail data sources."""

    @abstractmethod
    async def search(
        self,
        lat: float,
        lon: float,
        radius_km: float = 25.0,
    ) -> list[TrailCandidate]:
        """Return trail candidates within radius of the given coordinates."""
        ...
