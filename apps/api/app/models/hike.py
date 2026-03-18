from pydantic import BaseModel


class PlanRequest(BaseModel):
    location: str = ""
    difficulty: str = ""
    duration: str = ""
    scenery: list[str] = []
    free_text: str = ""
    lat: float | None = None
    lon: float | None = None


class Trail(BaseModel):
    id: str
    name: str
    location: str
    distance: str
    elevation: str
    duration: str
    difficulty: str
    image: str
    description: str
    why_fits: str
    safety_notes: list[str]


class PlanResponse(BaseModel):
    trails: list[Trail]