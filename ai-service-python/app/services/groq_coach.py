"""Isolated Groq AI Career Coach service for CareerBridge.

Preserves existing career_advisor.py unchanged and never falls back silently to
other providers or fabricated placeholder outputs when Groq fails.
"""

from __future__ import annotations

import asyncio
import json
import os
import time
from typing import Any, Callable, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, ValidationError, field_validator

from app.services.langgraph_career_ai import (
    DEFAULT_LLM_CALL_TIMEOUT_SECONDS,
    DISCLAIMER_TEXT,
    CareerAiBadRequestError,
    CareerAiTimeoutError,
    CareerAiUpstreamError,
    _coerce_text_list,
    call_groq_json,
    get_groq_model,
)
from app.services.nlp_skills import normalize_skill_list

MAX_HISTORY_TURNS = 10
MAX_MESSAGE_CHARS = 2000
MAX_HISTORY_ITEM_CHARS = 1500
COACH_DISCLAIMER = (
    "AI recommendations are for guidance and preparation only. "
    "Verified employment outcomes depend on individual employer decisions."
)


class CoachHistoryTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_HISTORY_ITEM_CHARS)

    @field_validator("content", mode="before")
    @classmethod
    def _clean_content(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("history message content cannot be empty")
        return text[:MAX_HISTORY_ITEM_CHARS]


class GroqCoachAdviceResponse(BaseModel):
    advice: str = Field(min_length=1)
    response: str = Field(min_length=1)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
    suggestions: List[str] = Field(min_length=1)
    focusArea: str = "Career Comeback"
    disclaimer: str = COACH_DISCLAIMER

    @field_validator("advice", "response", "focusArea", mode="before")
    @classmethod
    def _strip_required(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("must not be empty")
        return text

    @field_validator("suggestions", mode="before")
    @classmethod
    def _clean_suggestions(cls, v: Any) -> List[str]:
        return _coerce_text_list(v)[:6]


class InterviewPrepQuestion(BaseModel):
    question: str = Field(min_length=1)
    tip: str = Field(min_length=1)
    focusArea: str = "General"

    @field_validator("question", "tip", "focusArea", mode="before")
    @classmethod
    def _strip_text(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("must not be empty")
        return text


class GroqInterviewPrepResponse(BaseModel):
    targetRole: str = Field(min_length=1)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
    questions: List[InterviewPrepQuestion] = Field(min_length=1)
    disclaimer: str = DISCLAIMER_TEXT


def _sanitize_history(history: Optional[List[Dict[str, Any]]]) -> List[Dict[str, str]]:
    if not history:
        return []
    cleaned: List[Dict[str, str]] = []
    for item in history[-MAX_HISTORY_TURNS:]:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        if role not in {"user", "assistant"}:
            continue
        content = str(item.get("content") or "").strip()
        if not content:
            continue
        turn = CoachHistoryTurn(role=role, content=content[:MAX_HISTORY_ITEM_CHARS])  # type: ignore[arg-type]
        cleaned.append(turn.model_dump())
    return cleaned


def _summarize_report_context(report: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not isinstance(report, dict) or not report:
        return {}
    candidate = report.get("candidate_data") if isinstance(report.get("candidate_data"), dict) else {}
    gap = report.get("career_gap_analysis") if isinstance(report.get("career_gap_analysis"), dict) else {}
    guidance = report.get("guidance") if isinstance(report.get("guidance"), dict) else report
    return {
        "existing_skills": _coerce_text_list(guidance.get("existing_skills") or candidate.get("skills"))[:15],
        "missing_skills": _coerce_text_list(guidance.get("missing_skills"))[:10],
        "recommended_job_roles": _coerce_text_list(guidance.get("recommended_job_roles"))[:6],
        "career_gap_summary": {
            "number_of_gaps": gap.get("number_of_gaps"),
            "total_gap_months": gap.get("total_gap_months"),
            "current_break": gap.get("current_break"),
        }
        if gap
        else None,
        "learning_roadmap_phases": [
            p.get("phase")
            for p in (guidance.get("learning_roadmap") or [])
            if isinstance(p, dict) and p.get("phase")
        ][:5],
    }


def generate_groq_career_advice_sync(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    """Generate validated Groq AI Career Coach advice synchronously."""
    message = str(payload.get("message") or payload.get("query") or "").strip()
    if not message:
        raise CareerAiBadRequestError("Coach message must not be empty.", error_code="EMPTY_COACH_MESSAGE", stage="groq_coach")
    if len(message) > MAX_MESSAGE_CHARS:
        raise CareerAiBadRequestError(
            f"Coach message exceeds maximum length of {MAX_MESSAGE_CHARS} characters.",
            error_code="COACH_MESSAGE_TOO_LONG",
            stage="groq_coach",
        )

    budget = float(
        timeout_seconds
        if timeout_seconds is not None
        else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS))
    )
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid coach deadline.", stage="groq_coach")

    deadline = time.monotonic() + budget
    target_role = str(payload.get("targetRole") or "Technology / Business Specialist").strip()
    life_situation = str(payload.get("lifeSituation") or "CAREER_BREAK_RETURN").strip()
    break_duration = str(payload.get("breakDuration") or "").strip()
    skills = normalize_skill_list(str(payload.get("skills") or ""))
    history = _sanitize_history(payload.get("history") if isinstance(payload.get("history"), list) else None)
    report_context = _summarize_report_context(payload.get("careerReportContext"))
    model = get_groq_model()

    system_prompt = """
You are CareerBridge AI Career Coach supporting women in India navigating pregnancy,
maternity leave, career breaks, and career comebacks.

Return ONLY valid JSON with this structure:
{
    "response": "Warm, concrete, practical guidance under 220 words tailored to the user's actual background and question.",
    "focusArea": "Short 2-4 word theme such as Resume Strategy, Skill Roadmap, Interview Readiness, or Career Comeback",
    "suggestions": [
        "Actionable next step 1",
        "Actionable next step 2",
        "Actionable next step 3"
    ]
}

Rules:
1. Ground your advice in the user's provided skills, career context, and question.
2. Never invent job openings, salary guarantees, or credentials the user did not share.
3. Provide realistic, supportive, actionable career comeback guidance.
""".strip()

    user_context = {
        "targetRole": target_role,
        "lifeSituation": life_situation,
        "breakDuration": break_duration or None,
        "skills": skills,
        "history": history,
        "careerReportSummary": report_context or None,
        "question": message,
    }

    raw = call_groq_json(
        system_prompt,
        json.dumps(user_context, indent=2),
        stage="groq_coach",
        deadline_monotonic=deadline,
        temperature=0.2,
        client_factory=groq_client_factory,
    )

    response_text = str(raw.get("response") or raw.get("advice") or "").strip()
    try:
        validated = GroqCoachAdviceResponse.model_validate(
            {
                "advice": response_text,
                "response": response_text,
                "provider": f"groq-{model}",
                "model": model,
                "suggestions": raw.get("suggestions"),
                "focusArea": raw.get("focusArea") or "Career Comeback",
                "disclaimer": COACH_DISCLAIMER,
            }
        )
    except ValidationError as exc:
        raise CareerAiUpstreamError(
            "Groq AI Coach returned an incomplete or invalid response.",
            error_code="GROQ_INVALID_RESPONSE",
            stage="groq_coach",
        ) from exc

    return validated.model_dump()


async def generate_groq_career_advice(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    budget = float(
        timeout_seconds
        if timeout_seconds is not None
        else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS))
    )
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid coach deadline.", stage="groq_coach")
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                generate_groq_career_advice_sync,
                payload,
                timeout_seconds=budget,
                groq_client_factory=groq_client_factory,
            ),
            timeout=budget,
        )
    except asyncio.TimeoutError as exc:
        raise CareerAiTimeoutError("Groq AI Coach timed out.", stage="groq_coach") from exc


def generate_groq_interview_prep_sync(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    """Generate validated Groq AI Interview Prep questions synchronously."""
    budget = float(
        timeout_seconds
        if timeout_seconds is not None
        else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS))
    )
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid interview prep deadline.", stage="groq_interview_prep")

    deadline = time.monotonic() + budget
    target_role = str(payload.get("targetRole") or "Software & Product Specialist").strip() or "Software & Product Specialist"
    break_duration = str(payload.get("breakDuration") or "career break").strip()
    break_reason = str(payload.get("breakReason") or "").strip()
    skills = normalize_skill_list(str(payload.get("skills") or ""))
    report_context = _summarize_report_context(payload.get("careerReportContext"))
    model = get_groq_model()

    system_prompt = """
You are CareerBridge AI Interview Coach helping returning professionals prepare for technical
and behavioral interviews with confidence.

Return ONLY valid JSON:
{
    "questions": [
        {
            "question": "Realistic interview question tailored to target role, skills, or career break framing",
            "tip": "Practical preparation tip referencing STAR or concrete examples",
            "focusArea": "Role Technical / Career Break Framing / System Design / First 90 Days"
        }
    ]
}

Rules:
1. Return 4 to 6 high-value questions relevant to the user's skills and target role.
2. Include at least one respectful, empowering career-break framing question.
3. Never invent fake employment history.
""".strip()

    user_prompt = json.dumps(
        {
            "targetRole": target_role,
            "breakDuration": break_duration,
            "breakReason": break_reason or None,
            "skills": skills,
            "careerReportSummary": report_context or None,
        },
        indent=2,
    )

    raw = call_groq_json(
        system_prompt,
        user_prompt,
        stage="groq_interview_prep",
        deadline_monotonic=deadline,
        temperature=0.2,
        client_factory=groq_client_factory,
    )

    try:
        validated = GroqInterviewPrepResponse.model_validate(
            {
                "targetRole": target_role,
                "provider": f"groq-{model}",
                "model": model,
                "questions": raw.get("questions"),
                "disclaimer": DISCLAIMER_TEXT,
            }
        )
    except ValidationError as exc:
        raise CareerAiUpstreamError(
            "Groq Interview Prep returned an incomplete or malformed response.",
            error_code="GROQ_INVALID_RESPONSE",
            stage="groq_interview_prep",
        ) from exc

    return validated.model_dump()


async def generate_groq_interview_prep(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    budget = float(
        timeout_seconds
        if timeout_seconds is not None
        else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS))
    )
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid interview prep deadline.", stage="groq_interview_prep")
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                generate_groq_interview_prep_sync,
                payload,
                timeout_seconds=budget,
                groq_client_factory=groq_client_factory,
            ),
            timeout=budget,
        )
    except asyncio.TimeoutError as exc:
        raise CareerAiTimeoutError("Groq Interview Prep timed out.", stage="groq_interview_prep") from exc


# ---------------------------------------------------------------------------
# Dynamic Skill Gap Analysis & Adaptive Mock Interview Simulator (Module 4.4-4.6)
# ---------------------------------------------------------------------------

class SkillRoadmapDetail(BaseModel):
    skill: str = Field(min_length=1)
    priority: Literal["High", "Medium", "Foundational"] = "High"
    reason: str = Field(min_length=1)
    courseSuggestion: str = Field(min_length=1)
    estimatedWeeks: int = Field(ge=1, le=24, default=2)
    roadmapSteps: List[str] = Field(min_length=1)

    @field_validator("skill", "reason", "courseSuggestion", mode="before")
    @classmethod
    def _clean_req_str(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("field cannot be empty")
        return text

    @field_validator("roadmapSteps", mode="before")
    @classmethod
    def _clean_steps(cls, v: Any) -> List[str]:
        steps = _coerce_text_list(v)[:6]
        if not steps:
            raise ValueError("roadmapSteps must contain at least one milestone")
        return steps


class DynamicSkillGapResponse(BaseModel):
    targetRole: str = Field(min_length=1)
    roleCategory: str = Field(min_length=1)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
    matchScore: int = Field(ge=0, le=100)
    readinessPercent: int = Field(ge=0, le=100)
    readinessEstimate: int = Field(ge=0, le=100)
    confidenceVerdict: str = Field(min_length=1)
    benchmarkSkills: List[str] = Field(min_length=1)
    matchedSkills: List[str] = Field(default_factory=list)
    missingSkills: List[str] = Field(default_factory=list)
    assessmentQuestions: List[Dict[str, str]] = Field(default_factory=list)
    recommendations: List[SkillRoadmapDetail] = Field(default_factory=list)
    disclaimer: str = DISCLAIMER_TEXT


class InterviewTurnResponse(BaseModel):
    questionNumber: int = Field(ge=1)
    maxQuestions: int = Field(ge=1, le=10)
    question: str = Field(min_length=1)
    questionType: Literal["ROLE_BASED", "TECHNICAL", "SCENARIO", "BEHAVIORAL", "CAREER_GAP", "FOLLOW_UP"] = "ROLE_BASED"
    focusArea: str = Field(min_length=1)
    rationale: str = Field(min_length=1)
    coachingTip: str = Field(min_length=1)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)

    @field_validator("question", "focusArea", "rationale", "coachingTip", mode="before")
    @classmethod
    def _clean_turn_str(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("field cannot be empty")
        return text


class InterviewQuestionFeedback(BaseModel):
    questionNumber: int = Field(ge=1)
    question: str = Field(min_length=1)
    score: int = Field(ge=0, le=100)
    strengths: List[str] = Field(default_factory=list)
    improvements: List[str] = Field(default_factory=list)
    feedback: str = Field(min_length=1)


class InterviewEvaluationResponse(BaseModel):
    targetRole: str = Field(min_length=1)
    overallScore: int = Field(ge=0, le=100)
    weightedBreakdown: Dict[str, int]
    strengths: List[str] = Field(min_length=1)
    improvements: List[str] = Field(min_length=1)
    recommendationSummary: str = Field(min_length=1)
    detailedFeedback: List[InterviewQuestionFeedback] = Field(min_length=1)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
    disclaimer: str = DISCLAIMER_TEXT


def generate_dynamic_skill_gap_sync(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    """Generate target-role-driven skill gap & per-skill roadmap using Groq + Pydantic validation."""
    target_role = str(payload.get("targetRole") or "").strip()
    if not target_role:
        raise CareerAiBadRequestError("Target role is required for Skill Gap Analysis.", error_code="MISSING_TARGET_ROLE", stage="groq_skill_gap")

    budget = float(timeout_seconds if timeout_seconds is not None else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS)))
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid skill gap deadline.", stage="groq_skill_gap")

    deadline = time.monotonic() + budget
    skills = normalize_skill_list(str(payload.get("currentSkills") or payload.get("skills") or ""))
    assessment_answers = payload.get("assessmentResponses") if isinstance(payload.get("assessmentResponses"), list) else []
    report_context = _summarize_report_context(payload.get("careerReportContext"))
    model = get_groq_model()

    system_prompt = """
You are CareerBridge AI Workforce Strategist supporting technical and non-technical career returners in India.
Evaluate the candidate's current skills against the requested target role dynamically — support ANY technical or non-technical domain (engineering, HR, finance, teaching, healthcare, operations, marketing, product, design, etc.).

Return ONLY valid JSON:
{
  "roleCategory": "e.g. Technical Engineering / Healthcare Administration / Human Resources / Finance / Education",
  "benchmarkSkills": ["6 to 8 essential contemporary skills for this exact target role"],
  "matchedSkills": ["Skills from the candidate profile or context matching the role"],
  "missingSkills": ["Specific skills needed to bridge the gap"],
  "matchScore": 65,
  "confidenceVerdict": "Concise 1-sentence readiness verdict tailored to role and current skills",
  "assessmentQuestions": [
    {"id": "q1", "question": "Targeted self-assessment or scenario check specific to this role", "skill": "Target skill name"}
  ],
  "recommendations": [
    {
      "skill": "Missing or stretch skill name",
      "priority": "High | Medium | Foundational",
      "reason": "Why this skill matters for the target role",
      "courseSuggestion": "Practical micro-course or applied project name",
      "estimatedWeeks": 2,
      "roadmapSteps": [
        "Step 1: Foundation concept",
        "Step 2: Hands-on practice exercise",
        "Step 3: Portfolio or workplace proof"
      ]
    }
  ]
}

Rules:
1. Never default a non-technical role (like HR, Teaching, Finance, Healthcare, Operations) to software skills unless the role asks for it.
2. Provide independent roadmapSteps for every recommended skill so learners can either inspect the roadmap or jump directly into learning.
3. Keep numbers accurate: matchScore 0-100, estimatedWeeks 1-12.
""".strip()

    user_prompt = json.dumps(
        {
            "targetRole": target_role,
            "currentSkills": skills,
            "assessmentResponses": assessment_answers,
            "careerReportSummary": report_context or None,
        },
        indent=2,
    )

    raw = call_groq_json(
        system_prompt,
        user_prompt,
        stage="groq_skill_gap",
        deadline_monotonic=deadline,
        temperature=0.2,
        client_factory=groq_client_factory,
    )

    score = int(max(0, min(100, int(raw.get("matchScore") or 50))))
    try:
        validated = DynamicSkillGapResponse.model_validate(
            {
                "targetRole": target_role,
                "roleCategory": raw.get("roleCategory") or "Role Benchmark",
                "provider": f"groq-{model}",
                "model": model,
                "matchScore": score,
                "readinessPercent": score,
                "readinessEstimate": score,
                "confidenceVerdict": raw.get("confidenceVerdict") or f"Evaluated readiness for {target_role}.",
                "benchmarkSkills": _coerce_text_list(raw.get("benchmarkSkills")) or ["Communication", "Problem Solving"],
                "matchedSkills": _coerce_text_list(raw.get("matchedSkills")),
                "missingSkills": _coerce_text_list(raw.get("missingSkills")),
                "assessmentQuestions": raw.get("assessmentQuestions") if isinstance(raw.get("assessmentQuestions"), list) else [],
                "recommendations": raw.get("recommendations") if isinstance(raw.get("recommendations"), list) else [],
                "disclaimer": DISCLAIMER_TEXT,
            }
        )
    except ValidationError as exc:
        raise CareerAiUpstreamError(
            "Groq Skill Gap Analyzer returned an incomplete or malformed response.",
            error_code="GROQ_INVALID_RESPONSE",
            stage="groq_skill_gap",
        ) from exc

    return validated.model_dump()


async def generate_dynamic_skill_gap(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    budget = float(timeout_seconds if timeout_seconds is not None else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS)))
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid skill gap deadline.", stage="groq_skill_gap")
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                generate_dynamic_skill_gap_sync,
                payload,
                timeout_seconds=budget,
                groq_client_factory=groq_client_factory,
            ),
            timeout=budget,
        )
    except asyncio.TimeoutError as exc:
        raise CareerAiTimeoutError("Groq Skill Gap Analyzer timed out.", stage="groq_skill_gap") from exc


def generate_adaptive_interview_turn_sync(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    """Generate the next single adaptive mock interview question based on role & prior answers."""
    target_role = str(payload.get("targetRole") or "Software & Product Specialist").strip() or "Software & Product Specialist"
    question_number = int(payload.get("questionNumber") or 1)
    max_questions = max(1, min(10, int(payload.get("maxQuestions") or 5)))
    skills = normalize_skill_list(str(payload.get("skills") or ""))
    history = payload.get("history") if isinstance(payload.get("history"), list) else []
    break_duration = str(payload.get("breakDuration") or "").strip()
    break_reason = str(payload.get("breakReason") or "").strip()
    report_context = _summarize_report_context(payload.get("careerReportContext"))
    model = get_groq_model()

    budget = float(timeout_seconds if timeout_seconds is not None else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS)))
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid interview turn deadline.", stage="groq_interview_turn")
    deadline = time.monotonic() + budget

    system_prompt = """
You are CareerBridge Adaptive Interviewer running a realistic 1-question-at-a-time mock interview.
Examine the target role (technical OR non-technical), candidate skills, and any previous Q&A answers in history.
Adapt your next question dynamically:
- Question 1: Open with a core role-relevant technical or domain competence question.
- Subsequent questions: If the previous answer was brief, vague, or missed key metrics/trade-offs, ask a targeted FOLLOW_UP probing deeper. Otherwise progress across SCENARIO, TECHNICAL/ROLE_BASED, and empathetic CAREER_GAP framing.

Return ONLY valid JSON:
{
  "question": "Single crisp interview question for the candidate right now",
  "questionType": "ROLE_BASED | TECHNICAL | SCENARIO | BEHAVIORAL | CAREER_GAP | FOLLOW_UP",
  "focusArea": "Short 2-4 word competency tested",
  "rationale": "1 short sentence explaining why this question follows the candidate's context or last answer",
  "coachingTip": "Brief hint (without giving away a script) on what makes a strong answer"
}
""".strip()

    user_prompt = json.dumps(
        {
            "targetRole": target_role,
            "questionNumber": question_number,
            "maxQuestions": max_questions,
            "skills": skills,
            "breakDuration": break_duration or None,
            "breakReason": break_reason or None,
            "priorTurns": history[-5:],
            "careerReportSummary": report_context or None,
        },
        indent=2,
    )

    raw = call_groq_json(
        system_prompt,
        user_prompt,
        stage="groq_interview_turn",
        deadline_monotonic=deadline,
        temperature=0.25,
        client_factory=groq_client_factory,
    )

    q_type = str(raw.get("questionType") or "ROLE_BASED").strip().upper()
    if q_type not in {"ROLE_BASED", "TECHNICAL", "SCENARIO", "BEHAVIORAL", "CAREER_GAP", "FOLLOW_UP"}:
        q_type = "ROLE_BASED"
    try:
        validated = InterviewTurnResponse.model_validate(
            {
                "questionNumber": question_number,
                "maxQuestions": max_questions,
                "question": raw.get("question"),
                "questionType": q_type,
                "focusArea": raw.get("focusArea") or "Core Competency",
                "rationale": raw.get("rationale") or "Aligned with your target role and interview progression.",
                "coachingTip": raw.get("coachingTip") or "Use concrete actions, measurable outcomes, and clear ownership.",
                "provider": f"groq-{model}",
                "model": model,
            }
        )
    except ValidationError as exc:
        raise CareerAiUpstreamError(
            "Groq Interview Simulator returned an incomplete question turn.",
            error_code="GROQ_INVALID_RESPONSE",
            stage="groq_interview_turn",
        ) from exc

    return validated.model_dump()


async def generate_adaptive_interview_turn(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    budget = float(timeout_seconds if timeout_seconds is not None else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS)))
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid interview turn deadline.", stage="groq_interview_turn")
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                generate_adaptive_interview_turn_sync,
                payload,
                timeout_seconds=budget,
                groq_client_factory=groq_client_factory,
            ),
            timeout=budget,
        )
    except asyncio.TimeoutError as exc:
        raise CareerAiTimeoutError("Groq Interview Simulator timed out.", stage="groq_interview_turn") from exc


def evaluate_interview_transcript_sync(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    """Produce weighted multi-dimensional interview evaluation across all answered turns."""
    target_role = str(payload.get("targetRole") or "Software & Product Specialist").strip()
    transcript = payload.get("transcript") if isinstance(payload.get("transcript"), list) else []
    if not transcript:
        raise CareerAiBadRequestError("Transcript must contain at least one answered question.", error_code="EMPTY_TRANSCRIPT", stage="groq_interview_eval")

    model = get_groq_model()
    budget = float(timeout_seconds if timeout_seconds is not None else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS)))
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid interview evaluation deadline.", stage="groq_interview_eval")
    deadline = time.monotonic() + budget

    system_prompt = """
You are CareerBridge Senior Hiring Assessor evaluating a completed mock interview transcript.
Score fairly and strictly based ONLY on the candidate's actual answers — never praise empty or off-topic answers.

Return ONLY valid JSON:
{
  "overallScore": 74,
  "weightedBreakdown": {
    "roleKnowledge": 76,
    "communication": 78,
    "problemSolving": 70,
    "gapConfidence": 75
  },
  "strengths": ["Concrete strength observed in answers"],
  "improvements": ["Specific area for improvement with actionable suggestion"],
  "recommendationSummary": "2-3 sentence overall evaluation summary for candidate (and HR if candidate consents to share)",
  "detailedFeedback": [
    {
      "questionNumber": 1,
      "question": "Question asked",
      "score": 75,
      "strengths": ["What worked"],
      "improvements": ["What was missing"],
      "feedback": "Direct actionable feedback for this response"
    }
  ]
}
""".strip()

    user_prompt = json.dumps({"targetRole": target_role, "transcript": transcript}, indent=2)
    raw = call_groq_json(
        system_prompt,
        user_prompt,
        stage="groq_interview_eval",
        deadline_monotonic=deadline,
        temperature=0.15,
        client_factory=groq_client_factory,
    )

    breakdown = raw.get("weightedBreakdown") if isinstance(raw.get("weightedBreakdown"), dict) else {}
    rk = int(max(0, min(100, int(breakdown.get("roleKnowledge") or 65))))
    cm = int(max(0, min(100, int(breakdown.get("communication") or 65))))
    ps = int(max(0, min(100, int(breakdown.get("problemSolving") or 65))))
    gc = int(max(0, min(100, int(breakdown.get("gapConfidence") or 65))))
    # Deterministic weighted composite: 35% Role Knowledge, 25% Problem Solving, 25% Communication, 15% Gap Confidence
    weighted_score = int(round(rk * 0.35 + ps * 0.25 + cm * 0.25 + gc * 0.15))

    try:
        validated = InterviewEvaluationResponse.model_validate(
            {
                "targetRole": target_role,
                "overallScore": weighted_score,
                "weightedBreakdown": {
                    "roleKnowledge": rk,
                    "communication": cm,
                    "problemSolving": ps,
                    "gapConfidence": gc,
                },
                "strengths": _coerce_text_list(raw.get("strengths")) or ["Provided structured interview responses."],
                "improvements": _coerce_text_list(raw.get("improvements")) or ["Add measurable impact metrics to key examples."],
                "recommendationSummary": raw.get("recommendationSummary") or "Candidate completed structured role-based interview practice.",
                "detailedFeedback": raw.get("detailedFeedback") if isinstance(raw.get("detailedFeedback"), list) else [],
                "provider": f"groq-{model}",
                "model": model,
                "disclaimer": DISCLAIMER_TEXT,
            }
        )
    except ValidationError as exc:
        raise CareerAiUpstreamError(
            "Groq Interview Evaluator returned an incomplete evaluation payload.",
            error_code="GROQ_INVALID_RESPONSE",
            stage="groq_interview_eval",
        ) from exc

    return validated.model_dump()


async def evaluate_interview_transcript(
    payload: Dict[str, Any],
    *,
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    budget = float(timeout_seconds if timeout_seconds is not None else os.getenv("AI_COACH_TIMEOUT_SECONDS", str(DEFAULT_LLM_CALL_TIMEOUT_SECONDS)))
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid interview evaluation deadline.", stage="groq_interview_eval")
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                evaluate_interview_transcript_sync,
                payload,
                timeout_seconds=budget,
                groq_client_factory=groq_client_factory,
            ),
            timeout=budget,
        )
    except asyncio.TimeoutError as exc:
        raise CareerAiTimeoutError("Groq Interview Evaluator timed out.", stage="groq_interview_eval") from exc
