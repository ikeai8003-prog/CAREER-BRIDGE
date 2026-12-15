"""Isolated LangGraph + Groq career-gap and resume analysis workflow.

Reuses the existing extraction, QKV representation, deterministic career-gap math,
and Groq prompt design from the reference LangGraph implementation while adding:
- Lazy EasyOCR initialization and isolated per-request temporary directories
- Bounded OCR concurrency that stays locked until the underlying OCR call exits
- 50-second overall deadline enforcement across extraction, OCR, and Groq calls
- Strict Pydantic v2 output validation and sanitized HTTP-mapped errors
"""

from __future__ import annotations

import asyncio
from datetime import date, datetime
import io
import json
import logging
import os
from pathlib import Path
import re
import tempfile
import threading
import time
from typing import Any, Callable, Dict, List, Literal, Optional, Tuple, TypedDict
from uuid import uuid4

from docx import Document
from dotenv import load_dotenv
from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    Groq,
    RateLimitError,
)
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field, ValidationError, field_validator
import pymupdf

from app.services.nlp_skills import (
    extract_skills_from_text,
    get_benchmark_skills,
    normalize_skill_list,
)

logger = logging.getLogger(__name__)

# Load .env cleanly without overriding already-set environment variables.
load_dotenv(override=False)

DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"
DEFAULT_OVERALL_DEADLINE_SECONDS = 50.0
DEFAULT_LLM_CALL_TIMEOUT_SECONDS = 25.0
DEFAULT_MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MiB
DEFAULT_MAX_PDF_PAGES = 20
DEFAULT_MAX_OCR_PAGES = 5
DEFAULT_MAX_CONCURRENT_OCR = 1

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"}
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg"}
PRESENT_MARKERS = {"present", "current", "currently", "now", "ongoing", "till date", "to date"}
DISCLAIMER_TEXT = (
    "AI analysis and career comeback recommendations are for guidance and preparation only. "
    "They do not guarantee job placement or reflect verified employer hiring decisions."
)

# Bounded OCR concurrency lock acquired inside the worker around the real EasyOCR call.
_OCR_CONCURRENCY_LIMIT = max(1, int(os.getenv("EASYOCR_MAX_CONCURRENT", str(DEFAULT_MAX_CONCURRENT_OCR))))
_OCR_SEMAPHORE = threading.BoundedSemaphore(value=_OCR_CONCURRENCY_LIMIT)
_OCR_READER_LOCK = threading.Lock()
_OCR_READER: Any = None


# ---------------------------------------------------------------------------
# Sanitized typed exceptions
# ---------------------------------------------------------------------------

class CareerAiError(Exception):
    """Base exception for isolated CareerBridge LangGraph/Groq errors."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 500,
        error_code: str = "CAREER_AI_ERROR",
        stage: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code
        self.stage = stage

    def to_dict(self) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "errorCode": self.error_code,
            "message": self.message,
        }
        if self.stage:
            payload["stage"] = self.stage
        return payload


class CareerAiBadRequestError(CareerAiError):
    def __init__(self, message: str, *, error_code: str = "INVALID_RESUME_INPUT", stage: Optional[str] = None) -> None:
        super().__init__(message, status_code=400, error_code=error_code, stage=stage)


class CareerAiUnsupportedMediaError(CareerAiError):
    def __init__(self, message: str, *, stage: Optional[str] = "document_extraction") -> None:
        super().__init__(message, status_code=415, error_code="UNSUPPORTED_FILE_FORMAT", stage=stage)


class CareerAiExtractionError(CareerAiError):
    def __init__(self, message: str, *, error_code: str = "EMPTY_EXTRACTED_TEXT", stage: Optional[str] = "document_extraction") -> None:
        super().__init__(message, status_code=422, error_code=error_code, stage=stage)


class CareerAiRateLimitError(CareerAiError):
    def __init__(self, message: str = "AI service is temporarily rate-limited. Please retry shortly.", *, stage: Optional[str] = None) -> None:
        super().__init__(message, status_code=429, error_code="GROQ_RATE_LIMITED", stage=stage)


class CareerAiUpstreamError(CareerAiError):
    def __init__(self, message: str, *, error_code: str = "AI_UPSTREAM_ERROR", stage: Optional[str] = None) -> None:
        super().__init__(message, status_code=502, error_code=error_code, stage=stage)


class CareerAiConfigError(CareerAiError):
    def __init__(self, message: str, *, error_code: str = "AI_SERVICE_UNAVAILABLE", stage: Optional[str] = None) -> None:
        super().__init__(message, status_code=503, error_code=error_code, stage=stage)


class CareerAiTimeoutError(CareerAiError):
    def __init__(self, message: str = "AI resume analysis exceeded the processing deadline.", *, stage: Optional[str] = None) -> None:
        super().__init__(message, status_code=504, error_code="AI_PROCESSING_TIMEOUT", stage=stage)


# ---------------------------------------------------------------------------
# Pydantic v2 validation models
# ---------------------------------------------------------------------------

def _coerce_text_list(value: Any) -> List[str]:
    if value is None:
        return []
    if isinstance(value, str):
        items = [part.strip() for part in re.split(r"[\n;]+", value) if part.strip()]
        return list(dict.fromkeys(items))
    if not isinstance(value, list):
        return [str(value).strip()] if str(value).strip() else []
    cleaned: List[str] = []
    seen = set()
    for item in value:
        if item is None:
            continue
        if isinstance(item, dict):
            parts = [str(v).strip() for v in item.values() if v is not None and str(v).strip()]
            text = " - ".join(parts)
        else:
            text = str(item).strip()
        if text and text.lower() not in seen:
            seen.add(text.lower())
            cleaned.append(text)
    return cleaned


class EmploymentHistoryItem(BaseModel):
    company: Optional[str] = None
    role: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None

    @field_validator("company", "role", "start_date", "end_date", mode="before")
    @classmethod
    def _normalize_optional_str(cls, v: Any) -> Optional[str]:
        if v is None:
            return None
        text = str(v).strip()
        return text or None


class CandidateResumeData(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    education: List[str] = Field(default_factory=list)
    total_experience: Optional[str] = None
    employment_history: List[EmploymentHistoryItem] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    projects: List[str] = Field(default_factory=list)
    career_break_reason: Optional[str] = None

    @field_validator("name", "email", "total_experience", "career_break_reason", mode="before")
    @classmethod
    def _clean_optional_str(cls, v: Any) -> Optional[str]:
        if v is None:
            return None
        text = str(v).strip()
        return text or None

    @field_validator("education", "skills", "certifications", "projects", mode="before")
    @classmethod
    def _clean_string_lists(cls, v: Any) -> List[str]:
        return _coerce_text_list(v)

    @field_validator("employment_history", mode="before")
    @classmethod
    def _clean_employment(cls, v: Any) -> List[Any]:
        if v is None:
            return []
        if not isinstance(v, list):
            raise ValueError("employment_history must be a list")
        return [item for item in v if isinstance(item, (dict, EmploymentHistoryItem))]


class CareerGapItem(BaseModel):
    from_company: Optional[str] = Field(default=None, alias="from")
    to_company: Optional[str] = Field(default=None, alias="to")
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    gap_months: int = Field(ge=1)
    gap_years: float = Field(ge=0.0)

    model_config = {"populate_by_name": True}


class CurrentBreakInfo(BaseModel):
    since_company: Optional[str] = None
    since_date: Optional[str] = None
    gap_months: int = Field(ge=1)
    gap_years: float = Field(ge=0.0)


class CareerGapAnalysis(BaseModel):
    number_of_gaps: int = Field(ge=0)
    historical_gaps: List[CareerGapItem] = Field(default_factory=list)
    current_break: Optional[CurrentBreakInfo] = None
    total_gap_months: int = Field(default=0, ge=0)
    unparsed_periods_count: int = Field(default=0, ge=0)
    data_sufficient: bool = False


class RecommendedSkillItem(BaseModel):
    skill: str = Field(min_length=1)
    reason: str = Field(min_length=1)
    priority: Literal["High", "Medium", "Low"] = "Medium"

    @field_validator("skill", "reason", mode="before")
    @classmethod
    def _strip_required(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("must not be empty")
        return text

    @field_validator("priority", mode="before")
    @classmethod
    def _normalize_priority(cls, v: Any) -> str:
        raw = str(v or "").strip().lower()
        if "high" in raw:
            return "High"
        if "low" in raw:
            return "Low"
        return "Medium"


class LearningRoadmapPhase(BaseModel):
    phase: str = Field(min_length=1)
    duration: str = Field(min_length=1)
    topics: List[str] = Field(min_length=1)
    practical_projects: List[str] = Field(default_factory=list)

    @field_validator("phase", "duration", mode="before")
    @classmethod
    def _strip_required_str(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("must not be empty")
        return text

    @field_validator("topics", "practical_projects", mode="before")
    @classmethod
    def _clean_phase_lists(cls, v: Any) -> List[str]:
        return _coerce_text_list(v)


class CareerComebackGuidance(BaseModel):
    career_summary: str = Field(min_length=1)
    identified_experience: List[str] = Field(default_factory=list)
    existing_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    recommended_skills: List[RecommendedSkillItem] = Field(min_length=1)
    learning_roadmap: List[LearningRoadmapPhase] = Field(min_length=1)
    recommended_job_roles: List[str] = Field(min_length=1)
    resume_improvements: List[str] = Field(min_length=1)
    interview_preparation: List[str] = Field(min_length=1)
    career_reentry_strategy: List[str] = Field(min_length=1)
    final_recommendation: str = Field(min_length=1)

    @field_validator("career_summary", "final_recommendation", mode="before")
    @classmethod
    def _strip_summary(cls, v: Any) -> str:
        text = str(v or "").strip()
        if not text:
            raise ValueError("must not be empty")
        return text

    @field_validator(
        "identified_experience",
        "existing_skills",
        "missing_skills",
        "recommended_job_roles",
        "resume_improvements",
        "interview_preparation",
        "career_reentry_strategy",
        mode="before",
    )
    @classmethod
    def _clean_list_field(cls, v: Any) -> List[str]:
        return _coerce_text_list(v)


class CareerAiAnalysisReport(BaseModel):
    schema_version: str = "langgraph-groq-v1"
    model: str
    file_type: str
    used_ocr: bool = False
    extracted_text_length: int = Field(ge=1)
    candidate_data: CandidateResumeData
    career_gap_analysis: CareerGapAnalysis
    skill_gap_benchmark: Dict[str, Any] = Field(default_factory=dict)
    guidance: CareerComebackGuidance
    timings_ms: Dict[str, int] = Field(default_factory=dict)
    disclaimer: str = DISCLAIMER_TEXT


# ---------------------------------------------------------------------------
# LangGraph shared workflow state
# ---------------------------------------------------------------------------

class CareerWorkflowState(TypedDict, total=False):
    file_bytes: bytes
    filename: str
    content_type: str
    file_path: str
    target_role: str
    life_situation: str
    break_reason: str
    deadline_monotonic: float

    file_type: str
    used_ocr: bool
    extracted_text: str
    deterministic_skills: List[str]
    candidate_data: Dict[str, Any]
    qkv_records: List[Dict[str, Any]]
    career_gap_analysis: Dict[str, Any]
    skill_gap_benchmark: Dict[str, Any]
    raw_guidance: Dict[str, Any]
    roadmap_payload: List[Dict[str, Any]]
    comeback_payload: Dict[str, Any]
    final_report: Dict[str, Any]
    timings_ms: Dict[str, int]

    error: str
    error_code: str
    error_status: int
    error_stage: str


# ---------------------------------------------------------------------------
# Deadline, Groq configuration, and safe LLM helper
# ---------------------------------------------------------------------------

def get_groq_model() -> str:
    return (os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL).strip() or DEFAULT_GROQ_MODEL


def get_groq_api_key() -> str:
    return (os.getenv("GROQ_API_KEY") or "").strip()


def _remaining_seconds(deadline_monotonic: Optional[float], *, stage: str) -> float:
    if deadline_monotonic is None:
        return DEFAULT_OVERALL_DEADLINE_SECONDS
    remaining = deadline_monotonic - time.monotonic()
    if remaining <= 0:
        raise CareerAiTimeoutError(
            f"Processing timed out before completing stage '{stage}'.",
            stage=stage,
        )
    return remaining


def build_groq_client(*, timeout_seconds: float, stage: str) -> Groq:
    api_key = get_groq_api_key()
    if not api_key:
        raise CareerAiConfigError(
            "Groq AI service is not configured (missing GROQ_API_KEY).",
            error_code="GROQ_API_KEY_MISSING",
            stage=stage,
        )
    return Groq(api_key=api_key, timeout=max(1.0, float(timeout_seconds)))


def call_groq_json(
    system_prompt: str,
    user_prompt: str,
    *,
    stage: str,
    deadline_monotonic: Optional[float] = None,
    temperature: float = 0.1,
    client_factory: Optional[Callable[[float], Any]] = None,
) -> Dict[str, Any]:
    """Execute a deadline-bounded Groq chat completion returning parsed JSON."""
    remaining = _remaining_seconds(deadline_monotonic, stage=stage)
    per_call_timeout = min(DEFAULT_LLM_CALL_TIMEOUT_SECONDS, max(1.0, remaining))
    model = get_groq_model()

    try:
        client = client_factory(per_call_timeout) if client_factory else build_groq_client(timeout_seconds=per_call_timeout, stage=stage)
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
            temperature=temperature,
        )
    except CareerAiError:
        raise
    except APITimeoutError as exc:
        raise CareerAiTimeoutError(
            f"Groq inference timed out during stage '{stage}'.",
            stage=stage,
        ) from exc
    except RateLimitError as exc:
        raise CareerAiRateLimitError(stage=stage) from exc
    except AuthenticationError as exc:
        logger.warning("Groq authentication failed during stage=%s", stage)
        raise CareerAiConfigError(
            "AI provider authentication failed. Contact support to verify service configuration.",
            error_code="AI_PROVIDER_AUTH_FAILED",
            stage=stage,
        ) from exc
    except APIConnectionError as exc:
        logger.warning("Groq connection error during stage=%s: %s", stage, exc.__class__.__name__)
        raise CareerAiConfigError(
            "Unable to reach Groq AI service.",
            error_code="AI_SERVICE_UNAVAILABLE",
            stage=stage,
        ) from exc
    except APIStatusError as exc:
        status = getattr(exc, "status_code", None)
        logger.warning("Groq API status error stage=%s status=%s", stage, status)
        if status == 429:
            raise CareerAiRateLimitError(stage=stage) from exc
        raise CareerAiUpstreamError(
            "AI provider returned an unexpected upstream error.",
            error_code="GROQ_UPSTREAM_ERROR",
            stage=stage,
        ) from exc
    except TimeoutError as exc:
        raise CareerAiTimeoutError(stage=stage) from exc
    except Exception as exc:
        logger.warning("Unexpected Groq failure stage=%s type=%s", stage, exc.__class__.__name__)
        raise CareerAiUpstreamError(
            "AI inference failed unexpectedly.",
            error_code="GROQ_UPSTREAM_ERROR",
            stage=stage,
        ) from exc

    if not getattr(response, "choices", None):
        raise CareerAiUpstreamError(
            "AI provider returned an empty response.",
            error_code="GROQ_INVALID_RESPONSE",
            stage=stage,
        )

    raw_content = getattr(response.choices[0].message, "content", None)
    if not raw_content or not isinstance(raw_content, str):
        raise CareerAiUpstreamError(
            "AI provider returned empty message content.",
            error_code="GROQ_INVALID_RESPONSE",
            stage=stage,
        )

    parsed_text = raw_content.strip()
    if parsed_text.startswith("```"):
        parsed_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", parsed_text, flags=re.IGNORECASE | re.DOTALL).strip()

    try:
        parsed = json.loads(parsed_text)
    except json.JSONDecodeError as exc:
        raise CareerAiUpstreamError(
            "AI provider returned malformed JSON output.",
            error_code="GROQ_INVALID_RESPONSE",
            stage=stage,
        ) from exc

    if not isinstance(parsed, dict):
        raise CareerAiUpstreamError(
            "AI provider returned JSON that is not an object.",
            error_code="GROQ_INVALID_RESPONSE",
            stage=stage,
        )
    return parsed


# ---------------------------------------------------------------------------
# Lazy EasyOCR + concurrency guard + isolated file extraction
# ---------------------------------------------------------------------------

def get_ocr_reader() -> Any:
    """Lazily initialize EasyOCR on CPU without blocking app startup."""
    global _OCR_READER
    if _OCR_READER is not None:
        return _OCR_READER
    with _OCR_READER_LOCK:
        if _OCR_READER is None:
            try:
                import easyocr  # Lazy import so base FastAPI startup works without EasyOCR.
            except ImportError as exc:
                raise CareerAiConfigError(
                    "OCR engine (EasyOCR) is unavailable in this Python environment.",
                    error_code="OCR_UNAVAILABLE",
                    stage="document_extraction",
                ) from exc

            model_dir = (os.getenv("EASYOCR_MODULE_PATH") or os.getenv("EASYOCR_MODEL_STORAGE_DIR") or "").strip() or None
            kwargs: Dict[str, Any] = {"gpu": False, "verbose": False}
            if model_dir:
                Path(model_dir).mkdir(parents=True, exist_ok=True)
                kwargs["model_storage_directory"] = model_dir
            try:
                _OCR_READER = easyocr.Reader(["en"], **kwargs)
            except Exception as exc:
                logger.warning("EasyOCR initialization failed: %s", exc.__class__.__name__)
                raise CareerAiConfigError(
                    "OCR engine failed to initialize.",
                    error_code="OCR_INITIALIZATION_FAILED",
                    stage="document_extraction",
                ) from exc
        return _OCR_READER


def _acquire_ocr_slot(deadline_monotonic: Optional[float]) -> None:
    """Acquire bounded OCR slot respecting deadline before entering OCR."""
    while True:
        remaining = _remaining_seconds(deadline_monotonic, stage="document_extraction")
        wait_slice = min(0.1, max(0.01, remaining))
        if _OCR_SEMAPHORE.acquire(timeout=wait_slice):
            # Re-check remaining deadline immediately after acquiring slot.
            try:
                _remaining_seconds(deadline_monotonic, stage="document_extraction")
            except Exception:
                _OCR_SEMAPHORE.release()
                raise
            return


def _extract_image_text_locked(
    image_path: str,
    *,
    deadline_monotonic: Optional[float] = None,
    reader: Optional[Any] = None,
) -> str:
    """Serialize OCR execution; slot stays held until reader.readtext finishes."""
    _acquire_ocr_slot(deadline_monotonic)
    try:
        active_reader = reader if reader is not None else get_ocr_reader()
        results = active_reader.readtext(image_path, detail=0, paragraph=True)
        return "\n".join(str(line).strip() for line in results if str(line).strip())
    finally:
        # Always keep the semaphore locked until the underlying OCR call actually completes.
        _OCR_SEMAPHORE.release()


def _validate_upload_metadata(
    *,
    filename: str,
    content_bytes: bytes,
    content_type: str = "",
) -> str:
    if not content_bytes:
        raise CareerAiBadRequestError("Uploaded resume file is empty.", stage="document_extraction")
    if len(content_bytes) > DEFAULT_MAX_FILE_BYTES:
        raise CareerAiBadRequestError(
            f"Resume file exceeds maximum allowed size of {DEFAULT_MAX_FILE_BYTES // (1024 * 1024)} MB.",
            stage="document_extraction",
        )

    ext = Path(filename or "").suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise CareerAiUnsupportedMediaError(
            f"Unsupported resume format '{ext or 'unknown'}'. Allowed: PDF, DOCX, TXT, PNG, JPG, JPEG.",
        )

    lower_ct = (content_type or "").lower()
    if ext == ".pdf":
        if not content_bytes.lstrip().startswith(b"%PDF"):
            raise CareerAiBadRequestError("Invalid PDF file signature.", stage="document_extraction")
        if lower_ct and "pdf" not in lower_ct and "octet-stream" not in lower_ct:
            raise CareerAiUnsupportedMediaError("MIME type does not match PDF resume.")
    elif ext == ".png":
        if not content_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            raise CareerAiBadRequestError("Invalid PNG image signature.", stage="document_extraction")
    elif ext in {".jpg", ".jpeg"}:
        if not content_bytes.startswith(b"\xff\xd8\xff"):
            raise CareerAiBadRequestError("Invalid JPEG image signature.", stage="document_extraction")
    elif ext == ".docx":
        if not content_bytes.startswith(b"PK"):
            raise CareerAiBadRequestError("Invalid DOCX archive signature.", stage="document_extraction")

    return ext


def _extract_pdf_bytes(
    content_bytes: bytes,
    *,
    deadline_monotonic: Optional[float],
    ocr_reader: Optional[Any] = None,
) -> Tuple[str, bool, int]:
    extracted_pages: List[str] = []
    used_ocr = False
    ocr_pages_processed = 0

    try:
        pdf = pymupdf.open(stream=content_bytes, filetype="pdf")
    except Exception as exc:
        raise CareerAiBadRequestError("Unable to open PDF resume. The file may be corrupt.", stage="document_extraction") from exc

    try:
        page_count = pdf.page_count
        if page_count == 0:
            raise CareerAiExtractionError("PDF resume contains no pages.")
        if page_count > DEFAULT_MAX_PDF_PAGES:
            raise CareerAiBadRequestError(
                f"PDF exceeds maximum supported page count ({DEFAULT_MAX_PDF_PAGES}).",
                stage="document_extraction",
            )

        with tempfile.TemporaryDirectory(prefix="cb_ocr_pdf_") as tmpdir:
            temp_root = Path(tmpdir)
            for page_index, page in enumerate(pdf):
                _remaining_seconds(deadline_monotonic, stage="document_extraction")
                text = (page.get_text("text") or "").strip()

                # Fallback to OCR when the page has little or no selectable text.
                if len(text) < 30:
                    if ocr_pages_processed >= DEFAULT_MAX_OCR_PAGES:
                        break
                    used_ocr = True
                    ocr_pages_processed += 1
                    pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2))
                    temp_img = temp_root / f"page_{page_index}_{uuid4().hex}.png"
                    pix.save(str(temp_img))
                    try:
                        text = _extract_image_text_locked(
                            str(temp_img),
                            deadline_monotonic=deadline_monotonic,
                            reader=ocr_reader,
                        )
                    finally:
                        temp_img.unlink(missing_ok=True)

                if text.strip():
                    extracted_pages.append(text.strip())
    finally:
        pdf.close()

    return "\n\n".join(extracted_pages).strip(), used_ocr, page_count


def _extract_docx_bytes(content_bytes: bytes) -> str:
    try:
        doc = Document(io.BytesIO(content_bytes))
    except Exception as exc:
        raise CareerAiBadRequestError("Unable to read DOCX resume. The file may be corrupt.", stage="document_extraction") from exc

    blocks = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_cells = [cell.text.strip() for cell in row.cells if cell.text and cell.text.strip()]
            if row_cells:
                blocks.append(" | ".join(row_cells))
    return "\n".join(blocks).strip()


def _extract_image_bytes(
    content_bytes: bytes,
    ext: str,
    *,
    deadline_monotonic: Optional[float],
    ocr_reader: Optional[Any] = None,
) -> str:
    try:
        from PIL import Image

        with Image.open(io.BytesIO(content_bytes)) as img:
            img.verify()
    except Exception as exc:
        raise CareerAiBadRequestError("Invalid or corrupt image resume.", stage="document_extraction") from exc

    _remaining_seconds(deadline_monotonic, stage="document_extraction")
    with tempfile.TemporaryDirectory(prefix="cb_ocr_img_") as tmpdir:
        temp_img = Path(tmpdir) / f"resume_{uuid4().hex}{ext}"
        temp_img.write_bytes(content_bytes)
        try:
            return _extract_image_text_locked(
                str(temp_img),
                deadline_monotonic=deadline_monotonic,
                reader=ocr_reader,
            ).strip()
        finally:
            temp_img.unlink(missing_ok=True)


def extract_document_text_from_bytes(
    content_bytes: bytes,
    filename: str,
    *,
    content_type: str = "",
    deadline_monotonic: Optional[float] = None,
    ocr_reader: Optional[Any] = None,
) -> Tuple[str, str, bool]:
    """Extract clean text from PDF, DOCX, TXT, PNG, JPG, or JPEG bytes."""
    ext = _validate_upload_metadata(filename=filename, content_bytes=content_bytes, content_type=content_type)
    _remaining_seconds(deadline_monotonic, stage="document_extraction")

    if ext == ".pdf":
        text, used_ocr, _ = _extract_pdf_bytes(
            content_bytes,
            deadline_monotonic=deadline_monotonic,
            ocr_reader=ocr_reader,
        )
    elif ext in IMAGE_EXTENSIONS:
        text = _extract_image_bytes(
            content_bytes,
            ext,
            deadline_monotonic=deadline_monotonic,
            ocr_reader=ocr_reader,
        )
        used_ocr = True
    elif ext == ".docx":
        text = _extract_docx_bytes(content_bytes)
        used_ocr = False
    else:  # .txt
        decoded = content_bytes.decode("utf-8", errors="ignore")
        cleaned = re.sub(r"[^\x09\x0a\x0d\x20-\x7e\u00a0-\uffff]", " ", decoded)
        text = cleaned.strip()
        used_ocr = False

    if not text or not text.strip():
        code = "OCR_EXTRACTION_EMPTY" if used_ocr else "EMPTY_EXTRACTED_TEXT"
        raise CareerAiExtractionError(
            "No readable text could be extracted from the uploaded resume.",
            error_code=code,
            stage="document_extraction",
        )

    return text.strip(), ext, used_ocr


# ---------------------------------------------------------------------------
# Deterministic date & career-gap calculation helpers (reused + hardened)
# ---------------------------------------------------------------------------

def parse_month(value: Any, *, today: Optional[date] = None) -> Optional[Tuple[int, int]]:
    if value is None:
        return None
    raw = str(value).strip()
    if not raw:
        return None
    ref_today = today or date.today()
    if raw.lower() in PRESENT_MARKERS:
        return ref_today.year, ref_today.month

    formats = [
        "%Y-%m",
        "%Y/%m",
        "%Y-%m-%d",
        "%m/%Y",
        "%m-%Y",
        "%b %Y",
        "%B %Y",
        "%b-%Y",
        "%B-%Y",
        "%b, %Y",
        "%B, %Y",
        "%Y",
    ]
    for fmt in formats:
        try:
            parsed = datetime.strptime(raw, fmt)
            if 1950 <= parsed.year <= ref_today.year + 1:
                return parsed.year, parsed.month
        except ValueError:
            continue
    return None


def month_difference(start: Tuple[int, int], end: Tuple[int, int]) -> int:
    return (end[0] - start[0]) * 12 + (end[1] - start[1])


def is_present_marker(value: Any) -> bool:
    return bool(value and str(value).strip().lower() in PRESENT_MARKERS)


def build_qkv_records(candidate_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    return [
        {
            "query": f"Find candidate {key}",
            "key": key,
            "value": value,
        }
        for key, value in candidate_data.items()
    ]


def compute_career_gap_analysis(
    employment_history: List[Dict[str, Any]],
    *,
    today: Optional[date] = None,
) -> Dict[str, Any]:
    ref_today = today or date.today()
    valid_periods: List[Dict[str, Any]] = []
    unparsed_count = 0

    for job in employment_history or []:
        if not isinstance(job, dict):
            unparsed_count += 1
            continue
        start = parse_month(job.get("start_date"), today=ref_today)
        end = parse_month(job.get("end_date"), today=ref_today)
        if start and end and end >= start:
            valid_periods.append(
                {
                    "company": (job.get("company") or "Previous Organization").strip() if isinstance(job.get("company"), str) else job.get("company"),
                    "role": job.get("role"),
                    "start": start,
                    "end": end,
                    "is_current": is_present_marker(job.get("end_date")),
                }
            )
        else:
            unparsed_count += 1

    valid_periods.sort(key=lambda item: (item["start"], item["end"]))

    career_gaps: List[Dict[str, Any]] = []
    if valid_periods:
        active_end = valid_periods[0]["end"]
        active_company = valid_periods[0]["company"]

        for nxt in valid_periods[1:]:
            if nxt["start"] > active_end:
                gap_months = month_difference(active_end, nxt["start"]) - 1
                if gap_months > 0:
                    career_gaps.append(
                        {
                            "from": active_company,
                            "to": nxt["company"],
                            "start_date": f"{active_end[0]:04d}-{active_end[1]:02d}",
                            "end_date": f"{nxt['start'][0]:04d}-{nxt['start'][1]:02d}",
                            "gap_months": gap_months,
                            "gap_years": round(gap_months / 12, 2),
                        }
                    )
            if nxt["end"] >= active_end:
                active_end = nxt["end"]
                active_company = nxt["company"]

    current_break = None
    if valid_periods:
        has_current_role = any(period["is_current"] for period in valid_periods)
        if not has_current_role:
            latest_period = max(valid_periods, key=lambda item: item["end"])
            today_month = (ref_today.year, ref_today.month)
            gap_months = max(0, month_difference(latest_period["end"], today_month) - 1)
            if gap_months > 0:
                current_break = {
                    "since_company": latest_period["company"],
                    "since_date": f"{latest_period['end'][0]:04d}-{latest_period['end'][1]:02d}",
                    "gap_months": gap_months,
                    "gap_years": round(gap_months / 12, 2),
                }

    total_gap_months = sum(item["gap_months"] for item in career_gaps) + (current_break["gap_months"] if current_break else 0)

    return {
        "number_of_gaps": len(career_gaps),
        "historical_gaps": career_gaps,
        "current_break": current_break,
        "total_gap_months": total_gap_months,
        "unparsed_periods_count": unparsed_count,
        "data_sufficient": len(valid_periods) > 0,
    }


# ---------------------------------------------------------------------------
# Workflow builder (7 explicit LangGraph nodes)
# ---------------------------------------------------------------------------

def _error_state(exc: Exception, *, default_stage: str) -> Dict[str, Any]:
    if isinstance(exc, CareerAiError):
        return {
            "error": exc.message,
            "error_code": exc.error_code,
            "error_status": exc.status_code,
            "error_stage": exc.stage or default_stage,
        }
    return {
        "error": f"Unexpected failure during {default_stage}.",
        "error_code": "CAREER_AI_ERROR",
        "error_status": 500,
        "error_stage": default_stage,
    }


def _route_on_success(next_node: str) -> Callable[[CareerWorkflowState], str]:
    def _router(state: CareerWorkflowState) -> str:
        return END if state.get("error") else next_node

    return _router


def build_career_workflow(
    *,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
    ocr_reader: Optional[Any] = None,
    today_provider: Optional[Callable[[], date]] = None,
):
    """Compile the 7-stage LangGraph workflow reusing existing prompts & logic."""

    def _record_timing(state: CareerWorkflowState, stage_name: str, started_at: float) -> Dict[str, int]:
        timings = dict(state.get("timings_ms") or {})
        timings[stage_name] = int(round((time.monotonic() - started_at) * 1000))
        return timings

    # 1. Document Extraction
    def document_extraction_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            deadline = state.get("deadline_monotonic")
            if state.get("file_bytes") is not None:
                raw_bytes = state["file_bytes"]
                filename = state.get("filename") or "resume.pdf"
                content_type = state.get("content_type") or ""
            elif state.get("file_path"):
                path = Path(state["file_path"])
                if not path.exists() or not path.is_file():
                    raise CareerAiBadRequestError("Resume file could not be found.", stage="document_extraction")
                raw_bytes = path.read_bytes()
                filename = path.name
                content_type = state.get("content_type") or ""
            else:
                raise CareerAiBadRequestError("No resume document provided.", stage="document_extraction")

            text, ext, used_ocr = extract_document_text_from_bytes(
                raw_bytes,
                filename,
                content_type=content_type,
                deadline_monotonic=deadline,
                ocr_reader=ocr_reader,
            )
            det_skills, _ = extract_skills_from_text(text)

            return {
                "extracted_text": text,
                "file_type": ext,
                "used_ocr": used_ocr,
                "deterministic_skills": det_skills,
                "timings_ms": _record_timing(state, "document_extraction", started),
            }
        except Exception as exc:
            return _error_state(exc, default_stage="document_extraction")

    # 2. Resume Information Extraction (Groq Call 1)
    def resume_extraction_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            deadline = state.get("deadline_monotonic")
            extracted_text = state.get("extracted_text", "")

            system_prompt = """
You are an expert resume information extraction system.

Extract information from the provided resume.

Return ONLY valid JSON.

Never invent information.
If a field is unavailable, return null.

Extract:
{
    "name": "",
    "email": "",
    "education": [],
    "total_experience": "",
    "employment_history": [
        {
            "company": "",
            "role": "",
            "start_date": "YYYY-MM",
            "end_date": "YYYY-MM or Present"
        }
    ],
    "skills": [],
    "certifications": [],
    "projects": [],
    "career_break_reason": ""
}

Important:
- Preserve actual employment dates.
- Use null for unknown dates.
- Do not assume that missing employment dates represent a career break.
""".strip()

            raw_candidate = call_groq_json(
                system_prompt,
                extracted_text,
                stage="resume_extraction",
                deadline_monotonic=deadline,
                temperature=0.1,
                client_factory=groq_client_factory,
            )
            validated_candidate = CandidateResumeData.model_validate(raw_candidate)
            candidate_dict = validated_candidate.model_dump()
            qkv_records = build_qkv_records(candidate_dict)

            return {
                "candidate_data": candidate_dict,
                "qkv_records": qkv_records,
                "timings_ms": _record_timing(state, "resume_extraction", started),
            }
        except ValidationError as exc:
            logger.warning("Resume extraction validation error: %s", exc.errors())
            return _error_state(
                CareerAiUpstreamError(
                    "Extracted resume data failed schema validation.",
                    error_code="AI_VALIDATION_FAILED",
                    stage="resume_extraction",
                ),
                default_stage="resume_extraction",
            )
        except Exception as exc:
            return _error_state(exc, default_stage="resume_extraction")

    # 3. Career-Gap Analysis (Deterministic math)
    def career_gap_analysis_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            _remaining_seconds(state.get("deadline_monotonic"), stage="career_gap_analysis")
            candidate_data = state.get("candidate_data") or {}
            employment = candidate_data.get("employment_history") or []
            ref_today = today_provider() if today_provider else date.today()
            gap_result = compute_career_gap_analysis(employment, today=ref_today)
            return {
                "career_gap_analysis": gap_result,
                "timings_ms": _record_timing(state, "career_gap_analysis", started),
            }
        except Exception as exc:
            return _error_state(exc, default_stage="career_gap_analysis")

    # 4. Skill-Gap Identification (Benchmark alignment + Groq Call 2)
    def skill_gap_identification_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            deadline = state.get("deadline_monotonic")
            candidate_data = state.get("candidate_data") or {}
            career_gap = state.get("career_gap_analysis") or {}
            target_role = (state.get("target_role") or "").strip()
            life_situation = (state.get("life_situation") or "").strip()
            break_reason = (state.get("break_reason") or candidate_data.get("career_break_reason") or "").strip()

            benchmark_role = target_role or (
                (candidate_data.get("employment_history") or [{}])[0].get("role") or "Software & Product Specialist"
            )
            benchmark_skills = get_benchmark_skills(benchmark_role)
            resume_skills = normalize_skill_list(
                ",".join((candidate_data.get("skills") or []) + (state.get("deterministic_skills") or []))
            )
            resume_skill_lower = {s.lower() for s in resume_skills}
            matched_benchmark = [s for s in benchmark_skills if s.lower() in resume_skill_lower]
            missing_benchmark = [s for s in benchmark_skills if s.lower() not in resume_skill_lower]
            benchmark_summary = {
                "benchmarkRole": benchmark_role,
                "benchmarkSkills": benchmark_skills,
                "matchedBenchmarkSkills": matched_benchmark,
                "missingBenchmarkSkills": missing_benchmark,
            }

            system_prompt = """
You are an expert career counselor and technical skill recommendation AI.

Analyze the candidate's previous experience, education, existing skills and career gaps.

Generate a personalized career comeback report.

Return ONLY valid JSON using this structure:
{
    "career_summary": "",
    "identified_experience": [],
    "existing_skills": [],
    "missing_skills": [],
    "recommended_skills": [
        {
            "skill": "",
            "reason": "",
            "priority": "High/Medium/Low"
        }
    ],
    "learning_roadmap": [
        {
            "phase": "",
            "duration": "",
            "topics": [],
            "practical_projects": []
        }
    ],
    "recommended_job_roles": [],
    "resume_improvements": [],
    "interview_preparation": [],
    "career_reentry_strategy": [],
    "final_recommendation": ""
}

Rules:
1. Analyze the candidate's actual background.
2. Do not recommend unrelated technologies.
3. Consider the career break duration.
4. Identify skills that may need updating.
5. Recommend relevant industry skills.
6. Create a realistic learning roadmap.
7. Include practical projects.
8. Explain why every recommended skill is useful.
9. Never claim the candidate has skills that are not supported by the resume.
""".strip()

            context_block = {
                "target_role": target_role or None,
                "life_situation": life_situation or None,
                "career_break_reason": break_reason or None,
                "benchmark_comparison": benchmark_summary,
            }
            user_prompt = (
                f"CANDIDATE INFORMATION:\n{json.dumps(candidate_data, indent=2)}\n\n"
                f"CAREER GAP ANALYSIS:\n{json.dumps(career_gap, indent=2)}\n\n"
                f"CAREERBRIDGE CONTEXT:\n{json.dumps(context_block, indent=2)}\n\n"
                "Generate the complete personalized career comeback analysis."
            )

            raw_guidance = call_groq_json(
                system_prompt,
                user_prompt,
                stage="skill_gap_identification",
                deadline_monotonic=deadline,
                temperature=0.1,
                client_factory=groq_client_factory,
            )

            # Guard against ungrounded existing_skills claims by cross-checking resume evidence.
            allowed_lower = {s.lower() for s in resume_skills}
            raw_existing = _coerce_text_list(raw_guidance.get("existing_skills"))
            if allowed_lower:
                grounded_existing = [s for s in raw_existing if s.lower() in allowed_lower]
                if not grounded_existing:
                    grounded_existing = candidate_data.get("skills") or resume_skills
                raw_guidance["existing_skills"] = grounded_existing

            return {
                "skill_gap_benchmark": benchmark_summary,
                "raw_guidance": raw_guidance,
                "timings_ms": _record_timing(state, "skill_gap_identification", started),
            }
        except Exception as exc:
            return _error_state(exc, default_stage="skill_gap_identification")

    # 5. Personalized Learning Roadmap Structuring
    def learning_roadmap_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            _remaining_seconds(state.get("deadline_monotonic"), stage="learning_roadmap")
            raw_guidance = dict(state.get("raw_guidance") or {})
            raw_phases = raw_guidance.get("learning_roadmap")
            if not isinstance(raw_phases, list) or not raw_phases:
                raise CareerAiUpstreamError(
                    "AI response did not include a personalized learning roadmap.",
                    error_code="AI_VALIDATION_FAILED",
                    stage="learning_roadmap",
                )

            normalized_phases: List[Dict[str, Any]] = []
            for item in raw_phases:
                phase_obj = LearningRoadmapPhase.model_validate(item)
                normalized_phases.append(phase_obj.model_dump())

            return {
                "roadmap_payload": normalized_phases,
                "timings_ms": _record_timing(state, "learning_roadmap", started),
            }
        except ValidationError as exc:
            logger.warning("Learning roadmap validation error: %s", exc.errors())
            return _error_state(
                CareerAiUpstreamError(
                    "Personalized learning roadmap failed schema validation.",
                    error_code="AI_VALIDATION_FAILED",
                    stage="learning_roadmap",
                ),
                default_stage="learning_roadmap",
            )
        except Exception as exc:
            return _error_state(exc, default_stage="learning_roadmap")

    # 6. Career Comeback Recommendations Structuring
    def career_comeback_recommendations_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            _remaining_seconds(state.get("deadline_monotonic"), stage="career_comeback_recommendations")
            raw_guidance = dict(state.get("raw_guidance") or {})
            comeback_payload = {
                "career_summary": raw_guidance.get("career_summary"),
                "identified_experience": _coerce_text_list(raw_guidance.get("identified_experience")),
                "existing_skills": _coerce_text_list(raw_guidance.get("existing_skills")),
                "missing_skills": _coerce_text_list(raw_guidance.get("missing_skills")),
                "recommended_skills": raw_guidance.get("recommended_skills") or [],
                "learning_roadmap": state.get("roadmap_payload") or [],
                "recommended_job_roles": _coerce_text_list(raw_guidance.get("recommended_job_roles")),
                "resume_improvements": _coerce_text_list(raw_guidance.get("resume_improvements")),
                "interview_preparation": _coerce_text_list(raw_guidance.get("interview_preparation")),
                "career_reentry_strategy": _coerce_text_list(raw_guidance.get("career_reentry_strategy")),
                "final_recommendation": raw_guidance.get("final_recommendation"),
            }
            return {
                "comeback_payload": comeback_payload,
                "timings_ms": _record_timing(state, "career_comeback_recommendations", started),
            }
        except Exception as exc:
            return _error_state(exc, default_stage="career_comeback_recommendations")

    # 7. Structured Output Validation
    def output_validation_node(state: CareerWorkflowState) -> Dict[str, Any]:
        started = time.monotonic()
        try:
            _remaining_seconds(state.get("deadline_monotonic"), stage="output_validation")
            timings = _record_timing(state, "output_validation", started)

            report_obj = CareerAiAnalysisReport.model_validate(
                {
                    "schema_version": "langgraph-groq-v1",
                    "model": get_groq_model(),
                    "file_type": state.get("file_type") or "",
                    "used_ocr": bool(state.get("used_ocr", False)),
                    "extracted_text_length": len(state.get("extracted_text") or ""),
                    "candidate_data": state.get("candidate_data") or {},
                    "career_gap_analysis": state.get("career_gap_analysis") or {},
                    "skill_gap_benchmark": state.get("skill_gap_benchmark") or {},
                    "guidance": state.get("comeback_payload") or {},
                    "timings_ms": timings,
                    "disclaimer": DISCLAIMER_TEXT,
                }
            )
            return {
                "final_report": report_obj.model_dump(by_alias=True),
                "timings_ms": timings,
            }
        except ValidationError as exc:
            logger.warning("Final report Pydantic validation failed: %s", exc.errors())
            return _error_state(
                CareerAiUpstreamError(
                    "AI career analysis report failed final structured validation and was rejected.",
                    error_code="AI_VALIDATION_FAILED",
                    stage="output_validation",
                ),
                default_stage="output_validation",
            )
        except Exception as exc:
            return _error_state(exc, default_stage="output_validation")

    workflow = StateGraph(CareerWorkflowState)
    workflow.add_node("document_extraction", document_extraction_node)
    workflow.add_node("resume_extraction", resume_extraction_node)
    workflow.add_node("career_gap_analysis", career_gap_analysis_node)
    workflow.add_node("skill_gap_identification", skill_gap_identification_node)
    workflow.add_node("learning_roadmap", learning_roadmap_node)
    workflow.add_node("career_comeback_recommendations", career_comeback_recommendations_node)
    workflow.add_node("output_validation", output_validation_node)

    workflow.add_edge(START, "document_extraction")
    workflow.add_conditional_edges(
        "document_extraction",
        _route_on_success("resume_extraction"),
        {"resume_extraction": "resume_extraction", END: END},
    )
    workflow.add_conditional_edges(
        "resume_extraction",
        _route_on_success("career_gap_analysis"),
        {"career_gap_analysis": "career_gap_analysis", END: END},
    )
    workflow.add_conditional_edges(
        "career_gap_analysis",
        _route_on_success("skill_gap_identification"),
        {"skill_gap_identification": "skill_gap_identification", END: END},
    )
    workflow.add_conditional_edges(
        "skill_gap_identification",
        _route_on_success("learning_roadmap"),
        {"learning_roadmap": "learning_roadmap", END: END},
    )
    workflow.add_conditional_edges(
        "learning_roadmap",
        _route_on_success("career_comeback_recommendations"),
        {"career_comeback_recommendations": "career_comeback_recommendations", END: END},
    )
    workflow.add_conditional_edges(
        "career_comeback_recommendations",
        _route_on_success("output_validation"),
        {"output_validation": "output_validation", END: END},
    )
    workflow.add_edge("output_validation", END)

    return workflow.compile()


def _raise_on_workflow_error(result: CareerWorkflowState) -> None:
    if result.get("error"):
        status_code = int(result.get("error_status") or 500)
        error_code = str(result.get("error_code") or "CAREER_AI_ERROR")
        stage = result.get("error_stage")
        message = str(result["error"])
        if status_code == 400:
            raise CareerAiBadRequestError(message, error_code=error_code, stage=stage)
        if status_code == 415:
            raise CareerAiUnsupportedMediaError(message, stage=stage)
        if status_code == 422:
            raise CareerAiExtractionError(message, error_code=error_code, stage=stage)
        if status_code == 429:
            raise CareerAiRateLimitError(message, stage=stage)
        if status_code == 502:
            raise CareerAiUpstreamError(message, error_code=error_code, stage=stage)
        if status_code == 503:
            raise CareerAiConfigError(message, error_code=error_code, stage=stage)
        if status_code == 504:
            raise CareerAiTimeoutError(message, stage=stage)
        raise CareerAiError(message, status_code=status_code, error_code=error_code, stage=stage)


def analyze_resume_sync(
    content_bytes: bytes,
    filename: str,
    *,
    content_type: str = "",
    target_role: str = "",
    life_situation: str = "",
    break_reason: str = "",
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
    ocr_reader: Optional[Any] = None,
    today_provider: Optional[Callable[[], date]] = None,
) -> Dict[str, Any]:
    """Run the 7-stage LangGraph career analysis synchronously within the deadline."""
    budget = float(
        timeout_seconds
        if timeout_seconds is not None
        else os.getenv("AI_CAREER_TIMEOUT_SECONDS", str(DEFAULT_OVERALL_DEADLINE_SECONDS))
    )
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid processing deadline.", stage="document_extraction")

    agent = build_career_workflow(
        groq_client_factory=groq_client_factory,
        ocr_reader=ocr_reader,
        today_provider=today_provider,
    )
    result = agent.invoke(
        {
            "file_bytes": content_bytes,
            "filename": filename,
            "content_type": content_type,
            "target_role": target_role,
            "life_situation": life_situation,
            "break_reason": break_reason,
            "deadline_monotonic": time.monotonic() + budget,
        }
    )
    _raise_on_workflow_error(result)
    report = result.get("final_report")
    if not isinstance(report, dict):
        raise CareerAiUpstreamError(
            "Workflow completed without producing a validated report.",
            error_code="AI_VALIDATION_FAILED",
            stage="output_validation",
        )
    return report


async def analyze_resume_async(
    content_bytes: bytes,
    filename: str,
    *,
    content_type: str = "",
    target_role: str = "",
    life_situation: str = "",
    break_reason: str = "",
    timeout_seconds: Optional[float] = None,
    groq_client_factory: Optional[Callable[[float], Any]] = None,
    ocr_reader: Optional[Any] = None,
    today_provider: Optional[Callable[[], date]] = None,
) -> Dict[str, Any]:
    """Run the 7-stage workflow off the event loop with hard asyncio deadline guard.

    If asyncio.wait_for expires during OCR, _OCR_SEMAPHORE inside the worker thread stays
    locked until the underlying OCR invocation actually returns, preventing concurrent
    CPU/PyTorch saturation.
    """
    budget = float(
        timeout_seconds
        if timeout_seconds is not None
        else os.getenv("AI_CAREER_TIMEOUT_SECONDS", str(DEFAULT_OVERALL_DEADLINE_SECONDS))
    )
    if budget <= 0:
        raise CareerAiTimeoutError("Invalid processing deadline.", stage="document_extraction")

    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                analyze_resume_sync,
                content_bytes,
                filename,
                content_type=content_type,
                target_role=target_role,
                life_situation=life_situation,
                break_reason=break_reason,
                timeout_seconds=budget,
                groq_client_factory=groq_client_factory,
                ocr_reader=ocr_reader,
                today_provider=today_provider,
            ),
            timeout=budget,
        )
    except asyncio.TimeoutError as exc:
        raise CareerAiTimeoutError(
            f"AI resume analysis timed out after {int(budget)} seconds.",
            stage="workflow_timeout",
        ) from exc
