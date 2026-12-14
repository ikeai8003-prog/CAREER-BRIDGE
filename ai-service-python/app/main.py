from datetime import datetime, timezone
from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
import time

from app.config import settings
from app.routers import agents, assistant, matching, readiness, resume, training

REQUEST_COUNT = Counter(
    "careerbridge_ai_requests_total",
    "Total HTTP requests to FastAPI AI Service",
    ["method", "path", "status"],
)
REQUEST_LATENCY = Histogram(
    "careerbridge_ai_request_duration_seconds",
    "Request duration in seconds for FastAPI AI Service",
    ["path"],
)

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Python AI/ML Microservice for Resume Parsing, NLP Skill Extraction, Job Matching, Candidate Ranking, and Career Advisory.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_metrics_middleware(request: Request, call_next):
    # Enforce shared internal key when configured, except on health/metrics/docs probes
    if settings.internal_service_key and request.url.path.startswith("/api/"):
        header_key = request.headers.get("X-Internal-Service-Key", "")
        if header_key != settings.internal_service_key:
            return JSONResponse(status_code=403, content={"detail": "Forbidden: invalid internal service key."})

    start = time.perf_counter()
    response = await call_next(request)
    elapsed = time.perf_counter() - start
    REQUEST_COUNT.labels(request.method, request.url.path, str(response.status_code)).inc()
    REQUEST_LATENCY.labels(request.url.path).observe(elapsed)
    return response


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "llmConfigured": bool(settings.gemini_api_key or settings.openai_api_key),
        "agentsConfigured": bool(settings.nvidia_api_key),
        "agentModel": settings.nvidia_model,
    }


@app.get("/metrics")
async def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


app.include_router(resume.router)
app.include_router(matching.router)
app.include_router(assistant.router)
app.include_router(agents.router)
app.include_router(training.router)
app.include_router(readiness.router)

