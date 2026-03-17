from fastapi import APIRouter

from app.models.hike import PlanRequest, PlanResponse
from app.services.hike_planner import plan_hike

router = APIRouter(prefix="/hikes", tags=["hikes"])


@router.post("/plan", response_model=PlanResponse)
async def create_plan(request: PlanRequest) -> PlanResponse:
    trails = await plan_hike(request)
    return PlanResponse(trails=trails)
