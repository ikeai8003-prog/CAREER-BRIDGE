from typing import Any, Dict
from fastapi import APIRouter

from app.services.career_advisor import generate_career_advice, generate_interview_prep

router = APIRouter(prefix="/api/v1/assistant", tags=["AI Career Assistant"])


@router.post("/advice")
async def career_advice(payload: Dict[str, Any]):
    return await generate_career_advice(payload)


@router.post("/interview-prep")
async def interview_prep(payload: Dict[str, Any]):
    return generate_interview_prep(payload)

