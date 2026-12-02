"""Medical report extraction (PDF text, scanned PDF, photo) + deterministic range flagging.

- Files are processed in memory only; nothing is written to disk.
- Library first: pypdf text, or local OCR (RapidOCR) for scans/photos, parsed by rules in local_extract.
- Only when the rules miss something: model (NVIDIA first, Groq fallback; vision for scans/photos).
- LOW/NORMAL/HIGH flags are computed in code from the report's own reference ranges (never by the LLM).
"""
from __future__ import annotations

import base64
import io
import json
import re
from typing import Any, Dict, List, Optional, Tuple

import logging

import httpx

from app.agents import local_extract as lx
from app.agents.llm import AgentNotConfigured, clean_reply
from app.config import settings

MAX_BYTES = 10 * 1024 * 1024
MAX_PAGES = 5
MIN_TEXT_CHARS = 60           # scanned PDFs usually yield 0-20 chars of stray text
MAX_INLINE_IMAGE = 170_000    # NVIDIA inline image payload limit (~180 KB) with margin
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
PDF_TYPE = "application/pdf"


class ExtractionError(ValueError):
    """User-facing extraction problem (bad file, unreadable, not a report)."""


EXTRACT_PROMPT = """You extract data from a medical/lab report. Return ONLY JSON:
{"isMedicalReport": bool, "reportType": string, "reportDate": "YYYY-MM-DD" or null, "labName": string or null,
 "tests": [{"name": string, "value": string, "unit": string or null, "reference": string or null}],
 "advice": string or null}
Copy values exactly as printed. Do not guess missing values. Do not include patient name, ID, address or phone."""


# ---------------------------------------------------------------- flagging (deterministic)

_NUM = r"[-+]?\d+(?:[.,]\d+)?"


def _f(s: str) -> float:
    return float(s.replace(",", "."))


def parse_reference(ref: Optional[str]) -> Tuple[Optional[float], Optional[float]]:
    if not ref:
        return None, None
    r = ref.strip().lower().replace("–", "-").replace("—", "-").replace("to", "-")
    m = re.search(rf"({_NUM})\s*-\s*({_NUM})", r)
    if m:
        lo, hi = _f(m.group(1)), _f(m.group(2))
        return (lo, hi) if lo <= hi else (hi, lo)
    m = re.search(rf"(?:<|≤|<=|up\s*-?\s*|below|less than)\s*({_NUM})", r)
    if m:
        return None, _f(m.group(1))
    m = re.search(rf"(?:>|≥|>=|above|more than|greater than)\s*({_NUM})", r)
    if m:
        return _f(m.group(1)), None
    return None, None


def parse_value(v: Any) -> Optional[float]:
    if v is None:
        return None
    m = re.search(_NUM, str(v))
    return _f(m.group(0)) if m else None


def flag_test(test: Dict[str, Any]) -> Dict[str, Any]:
    lo, hi = parse_reference(test.get("reference"))
    val = parse_value(test.get("value"))
    status, far = "UNKNOWN", False
    if val is not None and (lo is not None or hi is not None):
        if lo is not None and val < lo:
            status, far = "LOW", val < lo * 0.67
        elif hi is not None and val > hi:
            status, far = "HIGH", val > hi * 1.5
        else:
            status = "NORMAL"
    return {**test, "status": status, "farOutOfRange": far}


def flag_report(report: Dict[str, Any]) -> Dict[str, Any]:
    tests = [flag_test(t) for t in report.get("tests") or [] if isinstance(t, dict) and t.get("name")]
    abnormal = [t for t in tests if t["status"] in ("LOW", "HIGH")]
    return {**report, "tests": tests, "abnormalCount": len(abnormal),
            "needsPromptAttention": any(t["farOutOfRange"] for t in abnormal)}


# ---------------------------------------------------------------- file handling

def _jpeg_under_limit(img) -> str:
    from PIL import Image
    img = img.convert("RGB")
    side = 1800
    while True:
        im = img.copy()
        im.thumbnail((side, side), Image.LANCZOS)
        for q in (85, 75, 65, 55):
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=q, optimize=True)
            if buf.tell() <= MAX_INLINE_IMAGE:
                return base64.b64encode(buf.getvalue()).decode()
        side = int(side * 0.8)
        if side < 600:
            raise ExtractionError("Image is too detailed to process. Please crop it to the report and try again.")


def _image_pages(data: bytes) -> List[str]:
    from PIL import Image, ImageOps
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
    except Exception:
        raise ExtractionError("Could not open the image. Please upload a JPG, PNG or WebP photo.")
    return [_jpeg_under_limit(img)]


def _pdf_text(data: bytes) -> Tuple[str, int]:
    from pypdf import PdfReader
    try:
        reader = PdfReader(io.BytesIO(data))
    except Exception:
        raise ExtractionError("Could not open the PDF. It may be damaged or password-protected.")
    if reader.is_encrypted:
        raise ExtractionError("This PDF is password-protected. Please upload an unlocked copy.")
    pages = reader.pages[:MAX_PAGES]
    text = "\n".join((p.extract_text() or "") for p in pages)
    return text.strip(), len(pages)


def _pdf_page_images(data: bytes) -> List[str]:
    import pypdfium2 as pdfium
    pdf = pdfium.PdfDocument(data)
    try:
        return [_jpeg_under_limit(pdf[i].render(scale=2).to_pil()) for i in range(min(len(pdf), MAX_PAGES))]
    finally:
        pdf.close()


# ---------------------------------------------------------------- model calls (NVIDIA first, Groq fallback)

log = logging.getLogger(__name__)


def _parse_json(text: str) -> Dict[str, Any]:
    m = re.search(r"\{.*\}", clean_reply(text), re.DOTALL)
    if not m:
        raise ExtractionError("Could not read the report. Please try a clearer photo or PDF.")
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        raise ExtractionError("Could not read the report. Please try a clearer photo or PDF.")


def _call(provider: str, content: Any, vision: bool) -> Dict[str, Any]:
    if provider == "nvidia":
        key = (settings.nvidia_extract_api_key or settings.nvidia_api_key) if vision else settings.nvidia_api_key
        model = settings.nvidia_extract_model if vision else settings.nvidia_model
        url, extra = settings.nvidia_base_url, {"chat_template_kwargs": {"enable_thinking": False}}
    elif provider == "groq":
        key, url = settings.groq_api_key, settings.groq_base_url
        model = settings.groq_vision_model if vision else settings.groq_model
        extra = {"response_format": {"type": "json_object"}}
        if "gpt-oss" in model:
            extra["reasoning_effort"] = "low"
    else:
        raise AgentNotConfigured(f"Unknown provider {provider}")
    if not key or not model:
        raise AgentNotConfigured(f"{provider} is not configured")
    body = {"model": model, "max_tokens": 2000, "temperature": 0.1,
            "messages": [{"role": "user", "content": content}], **extra}
    r = httpx.post(f"{url}/chat/completions", json=body, timeout=120, headers={"Authorization": f"Bearer {key}"})
    r.raise_for_status()
    return _parse_json(r.json()["choices"][0]["message"].get("content") or "")


def ask_model(content: Any) -> Dict[str, Any]:
    """JSON from the first provider that answers. A list of parts (images) is a vision request.
    The provider used is returned under "_provider"."""
    vision = isinstance(content, list)
    order = [p.strip() for p in settings.ai_text_providers.split(",") if p.strip()]
    errors: List[str] = []
    for provider in order:
        try:
            out = _call(provider, content, vision)
            out["_provider"] = provider
            return out
        except AgentNotConfigured as e:
            errors.append(str(e))
        except (httpx.HTTPError, ExtractionError, KeyError, ValueError) as e:
            log.warning("%s failed, trying next provider: %s", provider, e)
            errors.append(f"{provider}: {type(e).__name__}")
            last = e
    if all("not configured" in e for e in errors):
        raise AgentNotConfigured("No AI provider is configured: set NVIDIA_API_KEY or GROQ_API_KEY")
    if isinstance(locals().get("last"), ExtractionError):
        raise last
    raise RuntimeError("All AI providers failed: " + "; ".join(errors))


def extract_report(data: bytes, content_type: str) -> Dict[str, Any]:
    if not data:
        raise ExtractionError("The file is empty.")
    if len(data) > MAX_BYTES:
        raise ExtractionError("File is larger than 10 MB.")
    ct = (content_type or "").lower()
    if ct == PDF_TYPE or data[:5] == b"%PDF-":
        text, pages = _pdf_text(data)
        scanned = len(text) < MIN_TEXT_CHARS
        if scanned:
            lines = lx.ocr_pages(lx.pdf_images(data))
        else:
            lines = lx.text_to_lines(text)
        raw, why = lx.parse_lab_lines(lines) if lines else (None, "local OCR unavailable")
        source = "pdf-scan" if scanned else "pdf-text"
        if raw is None:
            log.info("Local report parse not used (%s); asking the model", why)
            raw = ask_model([{"type": "text", "text": EXTRACT_PROMPT}] +
                            [{"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b}"}} for b in _pdf_page_images(data)]
                            if scanned else f"{EXTRACT_PROMPT}\n\nREPORT TEXT:\n{text[:12000]}")
    elif ct in IMAGE_TYPES:
        pages, source = 1, "photo"
        try:
            img = lx.image_from_bytes(data)
        except Exception:
            raise ExtractionError("Could not open the image. Please upload a JPG, PNG or WebP photo.")
        lines = lx.ocr_pages([img])
        raw, why = lx.parse_lab_lines(lines) if lines else (None, "local OCR unavailable")
        if raw is None:
            log.info("Local photo parse not used (%s); asking the model", why)
            raw = ask_model([{"type": "text", "text": EXTRACT_PROMPT},
                             {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{_image_pages(data)[0]}"}}])
    else:
        raise ExtractionError("Unsupported file type. Please upload a PDF, JPG, PNG or WebP.")
    engine = raw.pop("_provider", "local")

    if raw.get("isMedicalReport") is False or not raw.get("tests"):
        raise ExtractionError("This doesn't look like a lab or medical report, or no test results were found.")
    report = {
        "reportType": str(raw.get("reportType") or "Lab report")[:120],
        "reportDate": raw.get("reportDate") if re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(raw.get("reportDate") or "")) else None,
        "labName": (str(raw["labName"])[:120] if raw.get("labName") else None),
        "tests": [{"name": str(t.get("name"))[:80], "value": str(t.get("value") or "")[:40],
                   "unit": (str(t["unit"])[:20] if t.get("unit") else None),
                   "reference": (str(t["reference"])[:60] if t.get("reference") else None)}
                  for t in raw.get("tests", [])[:60] if isinstance(t, dict) and t.get("name")],
        "advice": (str(raw["advice"])[:1000] if raw.get("advice") else None),
        "source": source, "pages": pages, "engine": engine,
    }
    return flag_report(report)
