"""Comprehensive tests for isolated Stage 2 LangGraph + Groq career AI modules."""

from __future__ import annotations

import asyncio
from datetime import date
import glob
import io
import json
import os
from pathlib import Path
import tempfile
import threading
import time
from typing import Any, List, Optional
from types import SimpleNamespace

from docx import Document
from groq import APITimeoutError, RateLimitError
import httpx
from PIL import Image, ImageDraw
import pymupdf
import pytest

from app.services import groq_coach, langgraph_career_ai
from app.services.langgraph_career_ai import (
    CareerAiBadRequestError,
    CareerAiConfigError,
    CareerAiExtractionError,
    CareerAiRateLimitError,
    CareerAiTimeoutError,
    CareerAiUnsupportedMediaError,
    CareerAiUpstreamError,
    analyze_resume_async,
    analyze_resume_sync,
    compute_career_gap_analysis,
    extract_document_text_from_bytes,
)


# ---------------------------------------------------------------------------
# Fake Groq / Fake OCR helpers
# ---------------------------------------------------------------------------

def _make_fake_groq_factory(responses: Optional[List[Any]] = None):
    queue = list(responses or [])

    class _FakeCompletions:
        def create(self, **kwargs):
            if not queue:
                raise AssertionError("Unexpected extra Groq call in test.")
            item = queue.pop(0)
            if isinstance(item, BaseException):
                raise item
            content = item if isinstance(item, str) else json.dumps(item)
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
            )

    class _FakeClient:
        def __init__(self, timeout_seconds: float) -> None:
            self.timeout_seconds = timeout_seconds
            self.chat = SimpleNamespace(completions=_FakeCompletions())

    return lambda timeout_seconds: _FakeCompletionsClientAdapter(_FakeClient(timeout_seconds))


class _FakeCompletionsClientAdapter:
    def __init__(self, inner: Any) -> None:
        self.chat = inner.chat


def _valid_candidate_json() -> dict:
    return {
        "name": "Priya Sharma",
        "email": "priya.sharma@example.com",
        "education": ["B.Tech Computer Science, Pune University (2017)"],
        "total_experience": "4 years",
        "employment_history": [
            {
                "company": "FinEdge Systems",
                "role": "Backend Engineer",
                "start_date": "2017-07",
                "end_date": "2019-06",
            },
            {
                "company": "CloudPay India",
                "role": "Senior Java Developer",
                "start_date": "2020-08",
                "end_date": "2022-09",
            },
        ],
        "skills": ["Java", "Spring Boot", "MySQL", "REST API", "Git"],
        "certifications": ["AWS Cloud Practitioner"],
        "projects": ["Payment Reconciliation Service"],
        "career_break_reason": "Maternity and childcare break",
    }


def _valid_guidance_json() -> dict:
    return {
        "career_summary": "Experienced Java and Spring Boot backend engineer returning after a structured caregiving break.",
        "identified_experience": [
            "Backend Engineer at FinEdge Systems (2017-07 to 2019-06)",
            "Senior Java Developer at CloudPay India (2020-08 to 2022-09)",
        ],
        "existing_skills": ["Java", "Spring Boot", "MySQL", "REST API", "Git", "Fabricated Quantum Skill"],
        "missing_skills": ["Docker", "Microservices", "Kubernetes"],
        "recommended_skills": [
            {
                "skill": "Docker",
                "reason": "Containerizing Spring Boot services is standard in modern backend teams.",
                "priority": "High",
            },
            {
                "skill": "Microservices",
                "reason": "Complements prior REST API experience for senior returnship interviews.",
                "priority": "medium",
            },
        ],
        "learning_roadmap": [
            {
                "phase": "Phase 1: Modern Java & Containers",
                "duration": "3 weeks",
                "topics": ["Java 17 features", "Dockerfiles and Compose"],
                "practical_projects": ["Containerize a Spring Boot + MySQL service"],
            },
            {
                "phase": "Phase 2: Distributed Services & Interview Prep",
                "duration": "4 weeks",
                "topics": ["Spring Boot actuator & resilience", "API system design"],
                "practical_projects": ["Build an idempotent payment webhook consumer"],
            },
        ],
        "recommended_job_roles": ["Senior Java Backend Engineer", "Java Returnship Developer"],
        "resume_improvements": ["Quantify API throughput improvements at CloudPay India"],
        "interview_preparation": ["Practice REST API versioning and SQL indexing questions"],
        "career_reentry_strategy": ["Frame 2022-present break concisely with recent container project"],
        "final_recommendation": "Target backend returnships highlighting Spring Boot delivery and new Docker labs.",
    }


def _build_text_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def _build_resume_image_bytes(fmt: str = "PNG") -> bytes:
    img = Image.new("RGB", (1100, 260), "white")
    draw = ImageDraw.Draw(img)
    draw.text((30, 50), "PRIYA SHARMA", fill="black")
    draw.text((30, 120), "JAVA SPRING BOOT MYSQL BACKEND", fill="black")
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def _build_scanned_pdf_bytes() -> bytes:
    png_bytes = _build_resume_image_bytes("PNG")
    doc = pymupdf.open()
    page = doc.new_page(width=1100, height=260)
    page.insert_image(page.rect, stream=png_bytes)
    data = doc.tobytes()
    doc.close()
    return data


def _build_docx_bytes() -> bytes:
    doc = Document()
    doc.add_paragraph("Priya Sharma - Backend Engineer")
    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Primary Skills"
    table.rows[0].cells[1].text = "Java, Spring Boot, MySQL"
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Document Extraction & OCR Tests
# ---------------------------------------------------------------------------

def test_pdf_text_extraction_uses_pymupdf_without_ocr():
    pdf_bytes = _build_text_pdf_bytes(
        "Priya Sharma\nBackend Engineer with 4 years of Java, Spring Boot, and MySQL experience."
    )
    text, ext, used_ocr = extract_document_text_from_bytes(
        pdf_bytes, "resume.pdf", content_type="application/pdf"
    )
    assert ext == ".pdf"
    assert used_ocr is False
    assert "Priya Sharma" in text
    assert "Spring Boot" in text


def test_docx_text_extraction_reads_paragraphs_and_tables():
    docx_bytes = _build_docx_bytes()
    text, ext, used_ocr = extract_document_text_from_bytes(
        docx_bytes,
        "resume.docx",
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    assert ext == ".docx"
    assert used_ocr is False
    assert "Priya Sharma - Backend Engineer" in text
    assert "Primary Skills | Java, Spring Boot, MySQL" in text


def test_txt_extraction_clean():
    txt_bytes = b"Ananya Rao\nPython FastAPI Docker Engineer\n2020-01 to Present"
    text, ext, used_ocr = extract_document_text_from_bytes(
        txt_bytes, "resume.txt", content_type="text/plain"
    )
    assert ext == ".txt"
    assert used_ocr is False
    assert "Python FastAPI" in text


def test_image_ocr_and_isolated_temp_cleanup():
    png_bytes = _build_resume_image_bytes("PNG")
    before_dirs = set(glob.glob(os.path.join(tempfile.gettempdir(), "cb_ocr_*")))
    seen_paths: List[str] = []

    class _MockReader:
        def readtext(self, image_path: str, detail: int = 0, paragraph: bool = True):
            seen_paths.append(image_path)
            assert os.path.exists(image_path)
            assert "cb_ocr_img_" in image_path
            return ["PRIYA SHARMA", "JAVA SPRING BOOT MYSQL BACKEND"]

    text, ext, used_ocr = extract_document_text_from_bytes(
        png_bytes, "resume.png", content_type="image/png", ocr_reader=_MockReader()
    )
    assert ext == ".png"
    assert used_ocr is True
    assert "JAVA SPRING BOOT" in text
    assert len(seen_paths) == 1
    assert not os.path.exists(seen_paths[0])
    after_dirs = set(glob.glob(os.path.join(tempfile.gettempdir(), "cb_ocr_*")))
    assert after_dirs - before_dirs == set()


def test_scanned_pdf_ocr_real_or_isolated():
    scanned_pdf = _build_scanned_pdf_bytes()
    before_dirs = set(glob.glob(os.path.join(tempfile.gettempdir(), "cb_ocr_*")))

    text, ext, used_ocr = extract_document_text_from_bytes(
        scanned_pdf, "scanned.pdf", content_type="application/pdf"
    )
    assert ext == ".pdf"
    assert used_ocr is True
    assert len(text.strip()) > 10
    assert any(token in text.upper() for token in ("PRIYA", "JAVA", "SPRING", "MYSQL"))
    after_dirs = set(glob.glob(os.path.join(tempfile.gettempdir(), "cb_ocr_*")))
    assert after_dirs - before_dirs == set()


def test_real_image_ocr_png_and_jpg_with_easyocr():
    for ext, fmt in ((".png", "PNG"), (".jpg", "JPEG")):
        img_bytes = _build_resume_image_bytes(fmt)
        text, detected_ext, used_ocr = extract_document_text_from_bytes(img_bytes, f"resume{ext}")
        assert detected_ext == ext
        assert used_ocr is True
        assert len(text.strip()) > 10
        assert any(token in text.upper() for token in ("PRIYA", "JAVA", "SPRING", "MYSQL"))


def test_unsupported_invalid_and_empty_documents():
    with pytest.raises(CareerAiUnsupportedMediaError) as exc_info:
        extract_document_text_from_bytes(b"binary", "malware.exe")
    assert exc_info.value.status_code == 415

    with pytest.raises(CareerAiBadRequestError) as empty_exc:
        extract_document_text_from_bytes(b"", "resume.pdf")
    assert empty_exc.value.status_code == 400

    with pytest.raises(CareerAiBadRequestError) as sig_exc:
        extract_document_text_from_bytes(b"not really a pdf", "fake.pdf", content_type="application/pdf")
    assert sig_exc.value.status_code == 400

    with pytest.raises(CareerAiExtractionError) as blank_txt:
        extract_document_text_from_bytes(b"   \n\t  ", "blank.txt")
    assert blank_txt.value.status_code == 422


# ---------------------------------------------------------------------------
# Deterministic Career-Gap Math Tests
# ---------------------------------------------------------------------------

def test_career_gap_calculation_historical_and_current_break():
    history = [
        {"company": "FinEdge", "role": "Engineer", "start_date": "2017-07", "end_date": "2019-06"},
        {"company": "CloudPay", "role": "Senior Engineer", "start_date": "2020-08", "end_date": "2022-09"},
    ]
    gaps = compute_career_gap_analysis(history, today=date(2024, 10, 1))
    assert gaps["data_sufficient"] is True
    assert gaps["number_of_gaps"] == 1
    assert gaps["historical_gaps"][0]["from"] == "FinEdge"
    assert gaps["historical_gaps"][0]["to"] == "CloudPay"
    assert gaps["historical_gaps"][0]["gap_months"] == 13
    assert gaps["current_break"] is not None
    assert gaps["current_break"]["since_company"] == "CloudPay"
    assert gaps["current_break"]["gap_months"] == 24
    assert gaps["total_gap_months"] == 37


def test_career_gap_present_role_overlapping_and_missing_dates():
    history = [
        {"company": "Alpha", "role": "Dev", "start_date": "2019-01", "end_date": "2022-06"},
        {"company": "Freelance", "role": "Mentor", "start_date": "2020-01", "end_date": "2020-12"},
        {"company": "Beta", "role": "Lead", "start_date": "Jul 2022", "end_date": "Present"},
        {"company": "Unknown", "role": "Advisor", "start_date": None, "end_date": None},
    ]
    gaps = compute_career_gap_analysis(history, today=date(2026, 12, 1))
    assert gaps["number_of_gaps"] == 0
    assert gaps["current_break"] is None
    assert gaps["unparsed_periods_count"] == 1
    assert gaps["data_sufficient"] is True


# ---------------------------------------------------------------------------
# Full 7-Node LangGraph Workflow + Skill-Gap + Validation + Error Handling
# ---------------------------------------------------------------------------

def test_full_langgraph_workflow_skill_gap_and_validation():
    pdf_bytes = _build_text_pdf_bytes(
        "Priya Sharma\nJava, Spring Boot, MySQL, REST API, Git\n"
        "FinEdge Systems (2017-07 to 2019-06)\nCloudPay India (2020-08 to 2022-09)\n"
        "Career break for maternity care."
    )
    factory = _make_fake_groq_factory([_valid_candidate_json(), _valid_guidance_json()])

    report = analyze_resume_sync(
        pdf_bytes,
        "priya_resume.pdf",
        target_role="Senior Java Backend Developer",
        life_situation="CAREER_BREAK_RETURN",
        groq_client_factory=factory,
        today_provider=lambda: date(2024, 10, 1),
    )

    assert report["schema_version"] == "langgraph-groq-v1"
    assert report["used_ocr"] is False
    assert report["candidate_data"]["name"] == "Priya Sharma"
    assert report["career_gap_analysis"]["number_of_gaps"] == 1
    assert "Docker" in report["guidance"]["missing_skills"]
    # Hallucinated existing skill must be filtered out against resume evidence
    assert "Fabricated Quantum Skill" not in report["guidance"]["existing_skills"]
    assert "Java" in report["guidance"]["existing_skills"]
    # Priority normalized to Literal["High", "Medium", "Low"]
    assert report["guidance"]["recommended_skills"][1]["priority"] == "Medium"
    assert len(report["guidance"]["learning_roadmap"]) == 2
    assert "document_extraction" in report["timings_ms"]
    assert "output_validation" in report["timings_ms"]


def test_groq_validation_rejects_malformed_and_incomplete_responses():
    pdf_bytes = _build_text_pdf_bytes("Priya Sharma - Java Spring Boot Developer")

    # Malformed non-JSON output
    bad_json_factory = _make_fake_groq_factory(["not valid json {{"])
    with pytest.raises(CareerAiUpstreamError) as bad_exc:
        analyze_resume_sync(pdf_bytes, "resume.pdf", groq_client_factory=bad_json_factory)
    assert bad_exc.value.status_code == 502

    # Valid extraction JSON, but guidance missing required learning_roadmap -> rejected
    incomplete_guidance = _valid_guidance_json()
    incomplete_guidance["learning_roadmap"] = []
    incomplete_factory = _make_fake_groq_factory([_valid_candidate_json(), incomplete_guidance])
    with pytest.raises(CareerAiUpstreamError) as val_exc:
        analyze_resume_sync(pdf_bytes, "resume.pdf", groq_client_factory=incomplete_factory)
    assert val_exc.value.status_code == 502
    assert val_exc.value.error_code == "AI_VALIDATION_FAILED"


def test_missing_api_key_and_rate_limit_handling(monkeypatch):
    pdf_bytes = _build_text_pdf_bytes("Priya Sharma - Python FastAPI Developer")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)

    with pytest.raises(CareerAiConfigError) as missing_key_exc:
        analyze_resume_sync(pdf_bytes, "resume.pdf")
    assert missing_key_exc.value.status_code == 503
    assert missing_key_exc.value.error_code == "GROQ_API_KEY_MISSING"

    fake_req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    fake_resp = httpx.Response(429, request=fake_req)
    rate_err = RateLimitError("Too many requests", response=fake_resp, body=None)
    rate_factory = _make_fake_groq_factory([rate_err])
    with pytest.raises(CareerAiRateLimitError) as rl_exc:
        analyze_resume_sync(pdf_bytes, "resume.pdf", groq_client_factory=rate_factory)
    assert rl_exc.value.status_code == 429


def test_timeout_handling_sync_and_groq_timeout():
    pdf_bytes = _build_text_pdf_bytes("Priya Sharma - Java Developer")

    fake_req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    timeout_factory = _make_fake_groq_factory([APITimeoutError(request=fake_req)])
    with pytest.raises(CareerAiTimeoutError) as exc_info:
        analyze_resume_sync(pdf_bytes, "resume.pdf", timeout_seconds=5.0, groq_client_factory=timeout_factory)
    assert exc_info.value.status_code == 504

    with pytest.raises(CareerAiTimeoutError) as expired_exc:
        analyze_resume_sync(pdf_bytes, "resume.pdf", timeout_seconds=0.0)
    assert expired_exc.value.status_code == 504


# ---------------------------------------------------------------------------
# OCR Concurrency & Cancellation Behavior Test
# ---------------------------------------------------------------------------

def test_ocr_concurrency_remains_limited_after_caller_timeout():
    """Verify OCR slot stays held until readtext() finishes even if awaiting coroutine times out."""
    png_bytes = _build_resume_image_bytes("PNG")
    release_first = threading.Event()
    first_entered = threading.Event()
    state_lock = threading.Lock()
    active_count = 0
    max_observed_active = 0
    call_order: List[str] = []

    class _ControlledOcrReader:
        def __init__(self) -> None:
            self._idx = 0

        def readtext(self, image_path: str, detail: int = 0, paragraph: bool = True):
            nonlocal active_count, max_observed_active
            with state_lock:
                self._idx += 1
                my_idx = self._idx
                active_count += 1
                max_observed_active = max(max_observed_active, active_count)
                call_order.append(f"enter_{my_idx}")
            try:
                if my_idx == 1:
                    first_entered.set()
                    assert release_first.wait(timeout=5.0)
                return ["PRIYA SHARMA", "JAVA SPRING BOOT"]
            finally:
                with state_lock:
                    call_order.append(f"exit_{my_idx}")
                    active_count -= 1

    reader = _ControlledOcrReader()

    async def _run_scenario():
        # Request 1 starts slow OCR and times out at 0.15s while reader thread is still blocked.
        task1 = asyncio.create_task(
            analyze_resume_async(
                png_bytes,
                "slow.png",
                timeout_seconds=0.15,
                groq_client_factory=_make_fake_groq_factory([_valid_candidate_json(), _valid_guidance_json()]),
                ocr_reader=reader,
            )
        )
        await asyncio.to_thread(first_entered.wait, 2.0)

        with pytest.raises(CareerAiTimeoutError):
            await task1

        # Request 2 begins BEFORE first OCR finishes: it must wait cleanly on the semaphore.
        task2 = asyncio.create_task(
            analyze_resume_async(
                png_bytes,
                "second.png",
                timeout_seconds=5.0,
                groq_client_factory=_make_fake_groq_factory([_valid_candidate_json(), _valid_guidance_json()]),
                ocr_reader=reader,
            )
        )
        await asyncio.sleep(0.15)
        with state_lock:
            assert "enter_2" not in call_order, "Second OCR started before cancelled first OCR finished!"

        release_first.set()
        report2 = await task2
        assert report2["candidate_data"]["name"] == "Priya Sharma"

    asyncio.run(_run_scenario())
    assert max_observed_active == 1
    assert call_order == ["enter_1", "exit_1", "enter_2", "exit_2"]


# ---------------------------------------------------------------------------
# Isolated Groq Career Coach Tests
# ---------------------------------------------------------------------------

def test_groq_coach_advice_and_interview_prep_and_error_guards(monkeypatch):
    coach_factory = _make_fake_groq_factory(
        [
            {
                "response": "Focus on containerizing your existing Spring Boot project and documenting your system design decisions.",
                "focusArea": "Skill Roadmap",
                "suggestions": ["Publish a Dockerized Spring Boot repo", "Practice SQL indexing"],
            }
        ]
    )
    advice = groq_coach.generate_groq_career_advice_sync(
        {
            "message": "How should I prepare after a 2-year career break?",
            "targetRole": "Senior Java Developer",
            "skills": "Java, Spring Boot, MySQL",
            "careerReportContext": {
                "candidate_data": {"skills": ["Java", "Spring Boot"]},
                "guidance": {"missing_skills": ["Docker"]},
            },
        },
        groq_client_factory=coach_factory,
    )
    assert "Spring Boot" in advice["response"]
    assert advice["provider"].startswith("groq-")
    assert len(advice["suggestions"]) == 2

    prep_factory = _make_fake_groq_factory(
        [
            {
                "questions": [
                    {
                        "question": "Walk us through your recent Spring Boot refactoring.",
                        "tip": "Highlight measurable latency or reliability gains.",
                        "focusArea": "Role Technical",
                    }
                ]
            }
        ]
    )
    prep = groq_coach.generate_groq_interview_prep_sync(
        {"targetRole": "Java Backend Developer", "skills": "Java, Spring Boot"},
        groq_client_factory=prep_factory,
    )
    assert prep["targetRole"] == "Java Backend Developer"
    assert len(prep["questions"]) == 1

    # Empty message -> 400
    with pytest.raises(CareerAiBadRequestError) as empty_msg:
        groq_coach.generate_groq_career_advice_sync({"message": "   "})
    assert empty_msg.value.status_code == 400

    # Missing API key -> 503 (never falls back to Gemini/OpenAI or fake template)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with pytest.raises(CareerAiConfigError) as no_key:
        groq_coach.generate_groq_career_advice_sync({"message": "Advise me"})
    assert no_key.value.status_code == 503

    # Incomplete Groq response -> 502 (never fabricates response)
    bad_coach_factory = _make_fake_groq_factory([{"response": "", "suggestions": []}])
    with pytest.raises(CareerAiUpstreamError) as bad_coach:
        groq_coach.generate_groq_career_advice_sync({"message": "Advise me"}, groq_client_factory=bad_coach_factory)
    assert bad_coach.value.status_code == 502
