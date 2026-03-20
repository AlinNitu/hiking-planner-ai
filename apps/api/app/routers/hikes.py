from fastapi import APIRouter
from pydantic import BaseModel

from app.models.hike import PlanRequest, PlanResponse
from app.services.hike_planner import plan_hike
from app.services.trail_qa import answer_trail_question

router = APIRouter(prefix="/hikes", tags=["hikes"])


@router.post("/plan", response_model=PlanResponse)
async def create_plan(request: PlanRequest) -> PlanResponse:
    return await plan_hike(request)


class QAEntry(BaseModel):
    question: str
    answer: str


class TrailAskRequest(BaseModel):
    trail: dict
    question: str
    history: list[QAEntry] = []


class TrailAskResponse(BaseModel):
    answer: str


@router.post("/ask", response_model=TrailAskResponse)
async def ask_about_trail(request: TrailAskRequest) -> TrailAskResponse:
    answer = await answer_trail_question(
        trail_context=request.trail,
        question=request.question,
        history=[h.model_dump() for h in request.history],
    )
    return TrailAskResponse(answer=answer)
