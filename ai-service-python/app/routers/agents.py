"""Internal agent endpoints. Called only by Spring (X-Internal-Service-Key enforced in main.py middleware).
userId comes from Spring's verified JWT, never from the browser."""
import json
from typing import Any, Dict, List

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from starlette.concurrency import run_in_threadpool

from app.agents.llm import AgentNotConfigured

router = APIRouter(prefix="/api/v1/agents", tags=["agents"])


def _agent(name: str):
    if name == "career":
        from app.agents.career import career_agent
        return career_agent
    if name == "report":
        from app.agents.report import report_agent
        return report_agent
    raise HTTPException(status_code=404, detail=f"Unknown agent '{name}'")


class ChatIn(BaseModel):
    userId: str = Field(min_length=1, max_length=191)
    message: str = Field(min_length=1, max_length=4000)
    context: Dict[str, Any] = Field(default_factory=dict)


class UserIn(BaseModel):
    userId: str = Field(min_length=1, max_length=191)


class QuizAnswers(UserIn):
    answers: List[int] = Field(max_length=30)


def chat_impl(name: str, body: ChatIn):
    agent = _agent(name)
    try:
        return agent.chat(body.userId, body.message.strip(), body.context)
    except AgentNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI provider error: {type(exc).__name__}: {str(exc)[:300]}")


@router.post("/{name}/chat")
def chat(name: str, body: ChatIn):
    return chat_impl(name, body)


@router.post("/{name}/stream")
def stream(name: str, body: ChatIn):
    """Server-Sent Events: live agent steps, then the final answer (same payload as /chat)."""
    agent = _agent(name)
    from app.agents.llm import get_llm
    safety_hit = bool(agent.spec.precheck and agent.spec.precheck(body.message.strip()))
    if not safety_hit:                 # emergency answers never need a model
        try:
            get_llm()                  # fail fast with 503 before streaming starts
        except AgentNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc))

    def events():
        try:
            for ev in agent.stream(body.userId, body.message.strip(), body.context):
                yield f"data: {json.dumps(ev, default=str)}\n\n"
        except Exception as exc:  # report errors inside the stream; headers are already sent
            err = {"type": "error", "detail": "The assistant could not finish this request. Please try again."}
            yield f"data: {json.dumps(err)}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/{name}/history")
def history(name: str, body: UserIn):
    try:
        return {"messages": _agent(name).history(body.userId)}
    except AgentNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.post("/{name}/reset")
def reset(name: str, body: UserIn):
    _agent(name).reset(body.userId)
    return {"ok": True}


async def _run_upload(fn, *args):
    from app.agents.report_extract import ExtractionError
    try:
        return await run_in_threadpool(fn, *args)
    except ExtractionError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except AgentNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Analysis failed: {type(exc).__name__}")


@router.post("/report/analyze")
async def analyze_report(userId: str = Form(..., min_length=1, max_length=191), context: str = Form("{}"),
                         file: UploadFile = File(...)):
    """Health report pipeline (app/agents/health_agent.py). File stays in memory."""
    from app.agents.health_agent import analyze_report as run
    from app.agents.report_extract import MAX_BYTES
    try:
        today = json.loads(context or "{}").get("today")
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid context")
    return await _run_upload(run, userId, await file.read(MAX_BYTES + 1), file.content_type or "", today)


@router.post("/career/analyze-resume")
async def analyze_resume(userId: str = Form(..., min_length=1, max_length=191), file: UploadFile = File(...)):
    """Career resume pipeline (app/agents/career_agent.py). File stays in memory."""
    from app.agents.career_agent import analyze_resume as run
    from app.agents.report_extract import MAX_BYTES
    return await _run_upload(run, userId, await file.read(MAX_BYTES + 1), file.content_type or "")


@router.post("/career/quiz/{quiz_id}/grade")
def grade_career_quiz(quiz_id: str, body: QuizAnswers):
    """Grades in code against the stored answer key (one attempt, owner only)."""
    from app.agents.career import grade_quiz
    try:
        return grade_quiz(body.userId, quiz_id, body.answers)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
