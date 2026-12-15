"""Isolated FastAPI router for LangGraph career analysis and Groq AI coach.

Exposes internal-only endpoints under /internal/career-ai/* intended to be called
exclusively by Spring Boot with X-Internal-Service-Key verification.
"""

from __future__ import annotations

import hmac
import logging
import os
from typing import Any, Callable, Coroutine, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, Header, Request, Response, UploadFile
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field

from app.config import settings
from app.services.groq_coach import (
    CoachHistoryTurn,
    DynamicSkillGapResponse,
    GroqCoachAdviceResponse,
    GroqInterviewPrepResponse,
    InterviewEvaluationResponse,
    InterviewTurnResponse,
    evaluate_interview_transcript,
    generate_adaptive_interview_turn,
    generate_dynamic_skill_gap,
    generate_groq_career_advice,
    generate_groq_interview_prep,
)
from app.services.langgraph_career_ai import (
    CareerAiAnalysisReport,
    CareerAiBadRequestError,
    CareerAiError,
    analyze_resume_async,
)

logger = logging.getLogger(__name__)

class CareerAiRoute(APIRoute):
    """Ensure all /internal/career-ai/* errors (including auth) return a uniform JSON schema."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        original_handler = super().get_route_handler()

        async def custom_handler(request: Request) -> Response:
            try:
                return await original_handler(request)
            except CareerAiError as exc:
                return JSONResponse(status_code=exc.status_code, content=exc.to_dict())

        return custom_handler


router = APIRouter(
    prefix="/internal/career-ai",
    tags=["Internal Career AI"],
    route_class=CareerAiRoute,
)


class CareerCoachAdviceRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: List[CoachHistoryTurn] = Field(default_factory=list, max_length=10)
    targetRole: Optional[str] = Field(default="Technology / Business Specialist", max_length=200)
    lifeSituation: Optional[str] = Field(default="CAREER_BREAK_RETURN", max_length=64)
    breakDuration: Optional[str] = Field(default="", max_length=120)
    skills: Optional[str] = Field(default="", max_length=2000)
    careerReportContext: Optional[Dict[str, Any]] = None


class CareerInterviewPrepRequest(BaseModel):
    targetRole: Optional[str] = Field(default="Software & Product Specialist", max_length=200)
    breakDuration: Optional[str] = Field(default="career break", max_length=120)
    breakReason: Optional[str] = Field(default="", max_length=300)
    skills: Optional[str] = Field(default="", max_length=2000)
    careerReportContext: Optional[Dict[str, Any]] = None


class DynamicSkillGapRequest(BaseModel):
    targetRole: str = Field(min_length=1, max_length=200)
    currentSkills: Optional[str] = Field(default="", max_length=3000)
    skills: Optional[str] = Field(default="", max_length=3000)
    assessmentResponses: List[Dict[str, Any]] = Field(default_factory=list, max_length=15)
    careerReportContext: Optional[Dict[str, Any]] = None


class AdaptiveInterviewTurnRequest(BaseModel):
    targetRole: str = Field(min_length=1, max_length=200)
    questionNumber: int = Field(default=1, ge=1, le=10)
    maxQuestions: int = Field(default=5, ge=1, le=10)
    skills: Optional[str] = Field(default="", max_length=2000)
    breakDuration: Optional[str] = Field(default="", max_length=120)
    breakReason: Optional[str] = Field(default="", max_length=300)
    history: List[Dict[str, Any]] = Field(default_factory=list, max_length=12)
    careerReportContext: Optional[Dict[str, Any]] = None


class InterviewEvaluateRequest(BaseModel):
    targetRole: str = Field(min_length=1, max_length=200)
    transcript: List[Dict[str, Any]] = Field(min_length=1, max_length=15)


def _resolve_internal_service_key() -> str:
    return (os.getenv("INTERNAL_SERVICE_KEY") or settings.internal_service_key or "").strip()


def _resolve_require_internal_key() -> bool:
    env_flag = os.getenv("REQUIRE_INTERNAL_SERVICE_KEY")
    if env_flag is not None:
        return env_flag.strip().lower() in {"1", "true", "yes", "on"}
    return bool(getattr(settings, "require_internal_service_key", False))


async def verify_internal_service_key(
    x_internal_service_key: Optional[str] = Header(default=None, alias="X-Internal-Service-Key"),
) -> None:
    """Validate internal service credentials in constant time without exposing secrets."""
    expected_key = _resolve_internal_service_key()
    if not expected_key:
        if _resolve_require_internal_key():
            raise CareerAiError(
                "Internal service authentication is not configured.",
                status_code=503,
                error_code="INTERNAL_AUTH_NOT_CONFIGURED",
                stage="internal_auth",
            )
        return

    if x_internal_service_key is None or not x_internal_service_key.strip():
        raise CareerAiError(
            "Unauthorized: missing internal service authentication header.",
            status_code=401,
            error_code="INTERNAL_AUTH_MISSING",
            stage="internal_auth",
        )

    provided_bytes = x_internal_service_key.strip().encode("utf-8")
    expected_bytes = expected_key.encode("utf-8")
    if not hmac.compare_digest(provided_bytes, expected_bytes):
        logger.warning("Rejected internal career-ai request with invalid X-Internal-Service-Key.")
        raise CareerAiError(
            "Forbidden: invalid internal service key.",
            status_code=403,
            error_code="INTERNAL_AUTH_INVALID",
            stage="internal_auth",
        )


async def _verified_internal_dependency(
    x_internal_service_key: Optional[str] = Header(default=None, alias="X-Internal-Service-Key"),
) -> None:
    await verify_internal_service_key(x_internal_service_key)


def _error_response(exc: CareerAiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content=exc.to_dict())


def _resolve_timeout(env_name: str, settings_attr: str, default: float) -> float:
    raw = os.getenv(env_name)
    if raw is not None and raw.strip():
        try:
            return float(raw.strip())
        except ValueError:
            pass
    return float(getattr(settings, settings_attr, default))


@router.post(
    "/analyze",
    response_model=CareerAiAnalysisReport,
    dependencies=[Depends(_verified_internal_dependency)],
)
async def analyze_resume(
    file: UploadFile = File(...),
    targetRole: Optional[str] = Form(default=""),
    lifeSituation: Optional[str] = Form(default=""),
    breakReason: Optional[str] = Form(default=""),
):
    """Run the 7-stage LangGraph + Groq career analysis over an uploaded resume."""
    try:
        content = await file.read()
        if not content:
            raise CareerAiBadRequestError("Uploaded resume file is empty.", stage="document_extraction")

        filename = (file.filename or "").strip() or "resume.pdf"
        timeout_seconds = _resolve_timeout("AI_CAREER_TIMEOUT_SECONDS", "ai_career_timeout_seconds", 50.0)
        report = await analyze_resume_async(
            content,
            filename,
            content_type=file.content_type or "",
            target_role=targetRole or "",
            life_situation=lifeSituation or "",
            break_reason=breakReason or "",
            timeout_seconds=timeout_seconds,
        )
        validated = CareerAiAnalysisReport.model_validate(report)
        return validated.model_dump(by_alias=True)
    except CareerAiError as exc:
        return _error_response(exc)
    except Exception as exc:
        logger.warning("Unexpected error in /internal/career-ai/analyze: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=500,
            content={
                "errorCode": "CAREER_AI_INTERNAL_ERROR",
                "message": "Internal AI processing failure.",
                "stage": "analyze",
            },
        )


@router.post(
    "/coach/advice",
    response_model=GroqCoachAdviceResponse,
    dependencies=[Depends(_verified_internal_dependency)],
)
async def coach_advice(payload: CareerCoachAdviceRequest):
    """Generate structured Groq AI Career Coach guidance."""
    try:
        timeout_seconds = _resolve_timeout("AI_COACH_TIMEOUT_SECONDS", "ai_coach_timeout_seconds", 25.0)
        result = await generate_groq_career_advice(
            payload.model_dump(),
            timeout_seconds=timeout_seconds,
        )
        validated = GroqCoachAdviceResponse.model_validate(result)
        return validated.model_dump()
    except CareerAiError as exc:
        return _error_response(exc)
    except Exception as exc:
        logger.warning("Unexpected error in /internal/career-ai/coach/advice: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=500,
            content={
                "errorCode": "CAREER_AI_INTERNAL_ERROR",
                "message": "Internal AI coach failure.",
                "stage": "coach_advice",
            },
        )


@router.post(
    "/coach/interview-prep",
    response_model=GroqInterviewPrepResponse,
    dependencies=[Depends(_verified_internal_dependency)],
)
async def coach_interview_prep(payload: CareerInterviewPrepRequest):
    """Generate structured Groq AI interview preparation questions."""
    try:
        timeout_seconds = _resolve_timeout("AI_COACH_TIMEOUT_SECONDS", "ai_coach_timeout_seconds", 25.0)
        result = await generate_groq_interview_prep(
            payload.model_dump(),
            timeout_seconds=timeout_seconds,
        )
        validated = GroqInterviewPrepResponse.model_validate(result)
        return validated.model_dump()
    except CareerAiError as exc:
        return _error_response(exc)
    except Exception as exc:
        logger.warning("Unexpected error in /internal/career-ai/coach/interview-prep: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=500,
            content={
                "errorCode": "CAREER_AI_INTERNAL_ERROR",
                "message": "Internal AI interview prep failure.",
                "stage": "coach_interview_prep",
            },
        )


@router.post(
    "/skill-gap",
    response_model=DynamicSkillGapResponse,
    dependencies=[Depends(_verified_internal_dependency)],
)
async def dynamic_skill_gap(payload: DynamicSkillGapRequest):
    """Evaluate dynamic technical & non-technical role skill gaps with per-skill roadmap steps."""
    try:
        timeout_seconds = _resolve_timeout("AI_COACH_TIMEOUT_SECONDS", "ai_coach_timeout_seconds", 25.0)
        result = await generate_dynamic_skill_gap(payload.model_dump(), timeout_seconds=timeout_seconds)
        return DynamicSkillGapResponse.model_validate(result).model_dump()
    except CareerAiError as exc:
        return _error_response(exc)
    except Exception as exc:
        logger.warning("Unexpected error in /internal/career-ai/skill-gap: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=500,
            content={"errorCode": "CAREER_AI_INTERNAL_ERROR", "message": "Internal AI skill gap failure.", "stage": "skill_gap"},
        )


@router.post(
    "/interview/turn",
    response_model=InterviewTurnResponse,
    dependencies=[Depends(_verified_internal_dependency)],
)
async def adaptive_interview_turn(payload: AdaptiveInterviewTurnRequest):
    """Generate one adaptive mock interview question at a time."""
    try:
        timeout_seconds = _resolve_timeout("AI_COACH_TIMEOUT_SECONDS", "ai_coach_timeout_seconds", 25.0)
        result = await generate_adaptive_interview_turn(payload.model_dump(), timeout_seconds=timeout_seconds)
        return InterviewTurnResponse.model_validate(result).model_dump()
    except CareerAiError as exc:
        return _error_response(exc)
    except Exception as exc:
        logger.warning("Unexpected error in /internal/career-ai/interview/turn: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=500,
            content={"errorCode": "CAREER_AI_INTERNAL_ERROR", "message": "Internal AI interview turn failure.", "stage": "interview_turn"},
        )


@router.post(
    "/interview/evaluate",
    response_model=InterviewEvaluationResponse,
    dependencies=[Depends(_verified_internal_dependency)],
)
async def evaluate_interview(payload: InterviewEvaluateRequest):
    """Generate final weighted mock interview evaluation across completed Q&A transcript."""
    try:
        timeout_seconds = _resolve_timeout("AI_COACH_TIMEOUT_SECONDS", "ai_coach_timeout_seconds", 25.0)
        result = await evaluate_interview_transcript(payload.model_dump(), timeout_seconds=timeout_seconds)
        return InterviewEvaluationResponse.model_validate(result).model_dump()
    except CareerAiError as exc:
        return _error_response(exc)
    except Exception as exc:
        logger.warning("Unexpected error in /internal/career-ai/interview/evaluate: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=500,
            content={"errorCode": "CAREER_AI_INTERNAL_ERROR", "message": "Internal AI interview evaluation failure.", "stage": "interview_evaluate"},
        )
