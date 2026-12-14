"""Internal readiness-assessment endpoints. Called only by Spring; key enforced by middleware."""
from typing import Dict, List

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.agents import readiness
from app.routers.training import _run

router = APIRouter(prefix="/api/v1/readiness", tags=["readiness"])


class GenerateIn(BaseModel):
    role: str = Field(max_length=120)
    level: str = Field(default="Beginner", max_length=40)
    background: str = Field(default="", max_length=1000)


class RubricPoint(BaseModel):
    criterion: str = Field(max_length=200)
    keywords: List[str] = Field(min_length=1, max_length=6)


class GradeIn(BaseModel):
    role: str = Field(max_length=120)
    question: str = Field(max_length=1200)
    modelAnswer: str = Field(default="", max_length=1000)
    rubric: List[RubricPoint] = Field(min_length=1, max_length=4)
    answer: str = Field(default="", max_length=3000)
    marks: int = Field(default=4, ge=1, le=10)
    language: str = Field(default="", max_length=20)   # set for coding answers
    starterCode: str = Field(default="", max_length=600)
    examples: List[Dict[str, str]] = Field(default_factory=list, max_length=3)


@router.post("/generate")
async def generate(body: GenerateIn):
    return await _run(readiness.generate, body.role, body.level, body.background)


@router.post("/grade")
async def grade(body: GradeIn):
    return await _run(readiness.grade, body.role, body.question, body.modelAnswer,
                      [r.model_dump() for r in body.rubric], body.answer, body.marks, body.language, body.starterCode, body.examples)
