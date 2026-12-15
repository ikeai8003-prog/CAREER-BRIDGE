"""FastAPI router integration tests for /internal/career-ai/* (Stage 3)."""

from __future__ import annotations

import json
import logging
from types import SimpleNamespace

from fastapi.testclient import TestClient
from groq import APITimeoutError, RateLimitError
import httpx
import pymupdf

from app.config import settings
from app.main import app
from app.services import groq_coach, langgraph_career_ai

client = TestClient(app)


def _sample_pdf_bytes() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "Priya Sharma\nBackend Engineer with Java Spring Boot MySQL (2018-01 to 2021-05)\nMaternity break.",
    )
    data = doc.tobytes()
    doc.close()
    return data


def _mock_groq_create(monkeypatch, queue: list):
    items = list(queue)

    class _FakeCompletions:
        def create(self, **kwargs):
            if not items:
                raise AssertionError("Unexpected Groq call")
            nxt = items.pop(0)
            if isinstance(nxt, BaseException):
                raise nxt
            content = nxt if isinstance(nxt, str) else json.dumps(nxt)
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
            )

    class _FakeGroqClient:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(completions=_FakeCompletions())

    monkeypatch.setenv("GROQ_API_KEY", "test-only-groq-key-secret")
    monkeypatch.setattr(langgraph_career_ai, "Groq", _FakeGroqClient)


def _valid_candidate() -> dict:
    return {
        "name": "Priya Sharma",
        "email": "priya@example.com",
        "education": ["B.Tech CS (2017)"],
        "total_experience": "3 years",
        "employment_history": [
            {
                "company": "FinEdge",
                "role": "Backend Engineer",
                "start_date": "2018-01",
                "end_date": "2021-05",
            }
        ],
        "skills": ["Java", "Spring Boot", "MySQL"],
        "certifications": [],
        "projects": [],
        "career_break_reason": "Maternity break",
    }


def _valid_guidance() -> dict:
    return {
        "career_summary": "Java backend developer preparing for technical returnship.",
        "identified_experience": ["Backend Engineer at FinEdge (2018-01 to 2021-05)"],
        "existing_skills": ["Java", "Spring Boot", "MySQL"],
        "missing_skills": ["Docker", "REST API"],
        "recommended_skills": [
            {
                "skill": "Docker",
                "reason": "Needed for containerized Spring Boot deployments.",
                "priority": "High",
            }
        ],
        "learning_roadmap": [
            {
                "phase": "Phase 1: Spring Boot Refresher",
                "duration": "2 weeks",
                "topics": ["Java 17", "Docker Compose"],
                "practical_projects": ["Dockerize Spring Boot API"],
            }
        ],
        "recommended_job_roles": ["Java Backend Engineer"],
        "resume_improvements": ["Highlight API reliability metrics"],
        "interview_preparation": ["Review concurrency and SQL indexing"],
        "career_reentry_strategy": ["Target structured backend returnships"],
        "final_recommendation": "Lead with Spring Boot fundamentals and a container demo.",
    }


def test_internal_auth_valid_missing_invalid_and_no_secret_leak(monkeypatch, caplog):
    monkeypatch.setattr(settings, "internal_service_key", "super-secret-internal-key-999")
    monkeypatch.delenv("INTERNAL_SERVICE_KEY", raising=False)

    # 1. Missing header -> 401
    with caplog.at_level(logging.WARNING):
        missing_resp = client.post(
            "/internal/career-ai/coach/advice",
            json={"message": "How do I prepare?"},
        )
    assert missing_resp.status_code == 401
    body = missing_resp.json()
    assert body["errorCode"] == "INTERNAL_AUTH_MISSING"
    assert "super-secret" not in missing_resp.text

    # 2. Invalid header -> 403 and secret not exposed
    invalid_resp = client.post(
        "/internal/career-ai/coach/advice",
        headers={"X-Internal-Service-Key": "wrong-candidate-guess"},
        json={"message": "How do I prepare?"},
    )
    assert invalid_resp.status_code == 403
    assert invalid_resp.json()["errorCode"] == "INTERNAL_AUTH_INVALID"
    assert "super-secret" not in invalid_resp.text
    assert "wrong-candidate-guess" not in caplog.text
    assert "super-secret" not in caplog.text

    # 3. Fail closed when REQUIRE_INTERNAL_SERVICE_KEY=true and key missing
    monkeypatch.setattr(settings, "internal_service_key", "")
    monkeypatch.setattr(settings, "require_internal_service_key", True)
    fail_closed = client.post(
        "/internal/career-ai/coach/advice",
        json={"message": "How do I prepare?"},
    )
    assert fail_closed.status_code == 503
    assert fail_closed.json()["errorCode"] == "INTERNAL_AUTH_NOT_CONFIGURED"


def test_analyze_and_coach_routes_return_validated_pydantic_responses(monkeypatch):
    monkeypatch.setattr(settings, "internal_service_key", "valid-key-123")
    _mock_groq_create(
        monkeypatch,
        [
            _valid_candidate(),
            _valid_guidance(),
            {
                "response": "Highlight your FinEdge backend reliability work alongside your Docker refresher project.",
                "focusArea": "Career Comeback",
                "suggestions": ["Refresh Docker Compose", "Practice SQL indexing"],
            },
            {
                "questions": [
                    {
                        "question": "How do you explain your break and recent upskilling?",
                        "tip": "Keep it forward-looking and concise.",
                        "focusArea": "Career Break Framing",
                    }
                ]
            },
        ],
    )
    headers = {"X-Internal-Service-Key": "valid-key-123"}

    # 1. /internal/career-ai/analyze
    analyze_resp = client.post(
        "/internal/career-ai/analyze",
        headers=headers,
        files={"file": ("priya.pdf", _sample_pdf_bytes(), "application/pdf")},
        data={"targetRole": "Java Backend Developer", "lifeSituation": "CAREER_BREAK_RETURN"},
    )
    assert analyze_resp.status_code == 200
    analyze_data = analyze_resp.json()
    assert analyze_data["schema_version"] == "langgraph-groq-v1"
    assert analyze_data["candidate_data"]["name"] == "Priya Sharma"
    assert analyze_data["guidance"]["recommended_job_roles"] == ["Java Backend Engineer"]

    # 2. /internal/career-ai/coach/advice
    advice_resp = client.post(
        "/internal/career-ai/coach/advice",
        headers=headers,
        json={
            "message": "How should I position my backend skills?",
            "targetRole": "Java Backend Developer",
            "skills": "Java, Spring Boot, MySQL",
            "careerReportContext": analyze_data,
        },
    )
    assert advice_resp.status_code == 200
    advice_data = advice_resp.json()
    assert "FinEdge" in advice_data["response"]
    assert advice_data["provider"].startswith("groq-")

    # 3. /internal/career-ai/coach/interview-prep
    prep_resp = client.post(
        "/internal/career-ai/coach/interview-prep",
        headers=headers,
        json={"targetRole": "Java Backend Developer", "skills": "Java, Spring Boot"},
    )
    assert prep_resp.status_code == 200
    prep_data = prep_resp.json()
    assert prep_data["targetRole"] == "Java Backend Developer"
    assert len(prep_data["questions"]) == 1


def test_missing_groq_api_key_invalid_files_rate_limit_and_timeouts(monkeypatch):
    monkeypatch.setattr(settings, "internal_service_key", "")
    monkeypatch.setattr(settings, "require_internal_service_key", False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)

    # Missing Groq API key -> 503 across endpoints (never exposes secrets)
    r_analyze_nokey = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("resume.pdf", _sample_pdf_bytes(), "application/pdf")},
    )
    assert r_analyze_nokey.status_code == 503
    assert r_analyze_nokey.json()["errorCode"] == "GROQ_API_KEY_MISSING"

    r_coach_nokey = client.post(
        "/internal/career-ai/coach/advice",
        json={"message": "Give advice"},
    )
    assert r_coach_nokey.status_code == 503
    assert r_coach_nokey.json()["errorCode"] == "GROQ_API_KEY_MISSING"

    # Unsupported file format -> 415
    r_unsupported = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("script.exe", b"MZbinary", "application/octet-stream")},
    )
    assert r_unsupported.status_code == 415
    assert r_unsupported.json()["errorCode"] == "UNSUPPORTED_FILE_FORMAT"

    # Empty upload / invalid signature -> 400
    r_empty = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert r_empty.status_code == 400

    r_bad_pdf = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("corrupt.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert r_bad_pdf.status_code == 400

    # Blank text -> 422
    r_blank_txt = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("blank.txt", b"   \n\t ", "text/plain")},
    )
    assert r_blank_txt.status_code == 422
    assert r_blank_txt.json()["errorCode"] == "EMPTY_EXTRACTED_TEXT"

    # Invalid coach body -> 422
    r_invalid_body = client.post(
        "/internal/career-ai/coach/advice",
        json={"message": ""},
    )
    assert r_invalid_body.status_code == 422

    # Groq rate limit -> 429
    fake_req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    _mock_groq_create(
        monkeypatch,
        [RateLimitError("Rate limited", response=httpx.Response(429, request=fake_req), body=None)],
    )
    r_rl = client.post(
        "/internal/career-ai/coach/interview-prep",
        json={"targetRole": "Java Developer"},
    )
    assert r_rl.status_code == 429
    assert r_rl.json()["errorCode"] == "GROQ_RATE_LIMITED"

    # Groq timeout -> 504
    _mock_groq_create(monkeypatch, [APITimeoutError(request=fake_req)])
    r_timeout = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("resume.pdf", _sample_pdf_bytes(), "application/pdf")},
    )
    assert r_timeout.status_code == 504
    assert r_timeout.json()["errorCode"] == "AI_PROCESSING_TIMEOUT"

    # OCR timeout -> 504
    async def _raise_ocr_timeout(*args, **kwargs):
        raise langgraph_career_ai.CareerAiTimeoutError("OCR timed out", stage="document_extraction")

    monkeypatch.setattr("app.routers.career_ai.analyze_resume_async", _raise_ocr_timeout)
    r_ocr_timeout = client.post(
        "/internal/career-ai/analyze",
        files={"file": ("scan.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert r_ocr_timeout.status_code == 504
    assert r_ocr_timeout.json()["errorCode"] == "AI_PROCESSING_TIMEOUT"


def test_existing_routes_health_and_metrics_remain_intact(monkeypatch):
    monkeypatch.setattr(settings, "internal_service_key", "")
    assert client.get("/health").status_code == 200
    assert client.get("/metrics").status_code == 200
    assert client.post("/api/v1/assistant/interview-prep", json={"targetRole": "QA Engineer"}).status_code == 200
