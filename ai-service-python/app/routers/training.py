"""Internal training endpoints (lessons, exam questions). Called only by Spring; key enforced by middleware."""
from typing import List

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.agents import training
from app.agents.llm import AgentNotConfigured

router = APIRouter(prefix="/api/v1/training", tags=["training"])


class LessonIn(BaseModel):
    track: str = Field(max_length=160)
    module: str = Field(max_length=160)
    objectives: List[str] = Field(default_factory=list, max_length=8)
    background: str = Field(default="", max_length=400)


class QuestionsIn(BaseModel):
    track: str = Field(max_length=160)
    topic: str = Field(max_length=300)
    objectives: List[str] = Field(default_factory=list, max_length=30)
    n: int = Field(default=5, ge=3, le=15)
    source: str = Field(default="ai_sample", max_length=40)


async def _run(fn, *args):
    try:
        return await run_in_threadpool(fn, *args)
    except training.TrainingContentError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except AgentNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Generation failed: {type(exc).__name__}")


@router.post("/lesson")
async def make_lesson(body: LessonIn):
    return await _run(training.lesson, body.track, body.module, [o[:200] for o in body.objectives], body.background)


@router.post("/questions")
async def make_questions(body: QuestionsIn):
    return await _run(training.questions, body.track, body.topic, [o[:200] for o in body.objectives], body.n, body.source)
