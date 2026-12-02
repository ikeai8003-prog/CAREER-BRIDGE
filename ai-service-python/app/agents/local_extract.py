"""Library-first extraction: OCR (RapidOCR, runs locally) + rule-based parsing.

The agents call this BEFORE any model. A result is only accepted when nothing looks lost
(e.g. a reference range with no value next to it, a job line without role/company); otherwise
the caller falls back to the model. Nothing is guessed here.
"""
from __future__ import annotations

import io
import logging
import re
from functools import lru_cache
from typing import Any, Dict, List, Optional, Tuple

log = logging.getLogger(__name__)

MIN_OCR_CONF = 0.6          # any box on a test row below this -> row treated as unreliable
OCR_MAX_SIDE = 2000
OCR_MAX_PAGES = 3

# ---------------------------------------------------------------- OCR


@lru_cache(maxsize=1)
def _ocr_engine():
    from rapidocr_onnxruntime import RapidOCR  # optional dependency; ImportError -> caller uses the model
    return RapidOCR()


def ocr_available() -> bool:
    try:
        _ocr_engine()
        return True
    except Exception as e:  # missing package / model files
        log.info("Local OCR unavailable: %s", e)
        return False


def ocr_lines(img) -> List[Tuple[str, float]]:
    """PIL image -> text lines (top to bottom) with the lowest box confidence on each line."""
    import numpy as np
    from PIL import Image

    img = img.convert("RGB")
    img.thumbnail((OCR_MAX_SIDE, OCR_MAX_SIDE), Image.LANCZOS)
    result, _ = _ocr_engine()(np.array(img))
    boxes = []
    for box, text, conf in result or []:
        xs, ys = [p[0] for p in box], [p[1] for p in box]
        boxes.append({"x0": min(xs), "x1": max(xs), "yc": sum(ys) / 4, "h": max(ys) - min(ys),
                      "text": str(text).strip(), "conf": float(conf)})
    # Chain boxes left-to-right into rows; following the previous box tolerates slanted photos.
    rows: List[Dict[str, Any]] = []
    for b in sorted(boxes, key=lambda b: b["x0"]):
        best, dist = None, None
        for r in rows:
            d = abs(r["yc"] - b["yc"])
            if d <= 0.7 * max(r["h"], b["h"]) and r["x1"] <= b["x0"] + 5 and (dist is None or d < dist):
                best, dist = r, d
        if best is None:
            rows.append({"items": [b], "yc": b["yc"], "h": b["h"], "x1": b["x1"], "y0": b["yc"]})
        else:
            best["items"].append(b)
            best.update(yc=b["yc"], h=b["h"], x1=b["x1"])
    rows.sort(key=lambda r: r["y0"])
    return [("  ".join(i["text"] for i in r["items"]), min(i["conf"] for i in r["items"])) for r in rows]


# ---------------------------------------------------------------- lab reports

_N = r"\d+(?:[.,]\d+)?"
_RANGE = rf"(?<![\d/-]){_N}\s*(?:-|–|to)\s*{_N}(?![\d/-])"
_TEST = re.compile(
    rf"(?P<name>(?:[A-Za-z][A-Za-z0-9()%/.'-]*\s+){{1,5}}?)"
    rf"(?P<value>[<>]?{_N})(?![\d.,])(?!\s*(?:-|–|to)\s*\d)\s*"
    rf"(?P<unit>[A-Za-zµ%][A-Za-z0-9µ%/^.*]*)?\s*"
    rf"(?:(?:ref(?:erence)?(?:\s*range)?|range|normal)\s*[:\-]?\s*)?"
    rf"(?P<ref>{_RANGE}|[<>≤≥]=?\s*{_N})?", re.IGNORECASE)
_STOP = {"test", "tests", "result", "results", "unit", "units", "reference", "ref", "range", "value", "lab", "report",
         "patient", "name", "age", "sex", "date", "sample", "investigation", "parameter", "normal", "biological",
         "interval", "observed", "the", "and", "of", "is"}
_UNITISH = re.compile(r"^(?:[a-zµ%]+/[a-z0-9]+|mg|g|ng|pg|iu|miu|mmol|umol|cells|lakhs?|million)$", re.IGNORECASE)
_ADVICE = re.compile(r"\b(?:advice|advised|recommendation|remarks|doctor'?s note)\s*[:\-]\s*(.+)", re.IGNORECASE)
_DATE = re.compile(r"\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b|\b(\d{4})-(\d{2})-(\d{2})\b")
_LAB = re.compile(r"lab|diagnostic|patholog|hospital|clinic|medical|health", re.IGNORECASE)


def _clean_name(raw: str) -> str:
    words = re.sub(r"([a-z])([A-Z][a-z])", r"\1 \2", raw).split()   # OCR glues "FastingGlucose"
    keep: List[str] = []
    for w in reversed(words):                                       # keep the words nearest the value
        if w.lower().strip(":.,") in _STOP or len(keep) == 4:
            break
        keep.insert(0, w.strip(":,"))
    name = " ".join(keep)
    return "" if (not name or _UNITISH.match(name)) else name


def _iso_date(text: str) -> Optional[str]:
    m = _DATE.search(text)
    if not m:
        return None
    if m.group(4):
        y, mo, d = int(m.group(4)), int(m.group(5)), int(m.group(6))
    else:  # Indian reports print day first
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
    return f"{y:04d}-{mo:02d}-{d:02d}" if 1 <= mo <= 12 and 1 <= d <= 31 else None


def parse_lab_lines(lines: List[Tuple[str, float]]) -> Tuple[Optional[Dict[str, Any]], str]:
    """Return (report, "") when complete, or (None, reason) when the model should take over."""
    tests, advice, lost = [], None, []
    seen = set()
    for text, conf in lines:
        a = _ADVICE.search(text)
        if a:
            advice = ((advice + " ") if advice else "") + a.group(1).strip()
            text = text[:a.start()]
        used = []
        for m in _TEST.finditer(text):
            name = _clean_name(m.group("name"))
            if not name or not (m.group("ref") or m.group("unit")):
                continue
            if conf < MIN_OCR_CONF:
                lost.append(f"low OCR confidence on '{name}'")
                continue
            ref = m.group("ref")
            tests.append({"name": name[:80], "value": m.group("value").replace(",", "."),
                          "unit": m.group("unit"), "reference": re.sub(r"\s+", " ", ref).strip() if ref else None})
            seen.add(name.lower())
            used.append((m.start(), m.end()))
        for r in re.finditer(_RANGE, text):  # a printed range that no test claimed = a value we failed to read
            if not any(s <= r.start() < e for s, e in used):
                lost.append(f"unread range '{r.group(0)}'")
    if lost:
        return None, "; ".join(lost[:3])
    if len(tests) < 2:
        return None, "fewer than 2 tests found"
    all_text = "\n".join(t for t, _ in lines)
    first = next((t for t, _ in lines if t.strip()), "")
    return {"isMedicalReport": True, "reportType": "Lab report", "reportDate": _iso_date(all_text),
            "labName": re.sub(r"\(.*?\)", "", first).strip()[:120] if _LAB.search(first) else None,
            "tests": tests, "advice": advice}, ""


def text_to_lines(text: str) -> List[Tuple[str, float]]:
    return [(ln, 1.0) for ln in text.splitlines() if ln.strip()]


def ocr_pages(images) -> Optional[List[Tuple[str, float]]]:
    if not ocr_available():
        return None
    lines: List[Tuple[str, float]] = []
    for img in images[:OCR_MAX_PAGES]:
        lines += ocr_lines(img)
    return lines


def image_from_bytes(data: bytes):
    from PIL import Image, ImageOps
    return ImageOps.exif_transpose(Image.open(io.BytesIO(data)))


def pdf_images(data: bytes):
    import pypdfium2 as pdfium
    pdf = pdfium.PdfDocument(data)
    try:
        return [pdf[i].render(scale=2).to_pil() for i in range(min(len(pdf), OCR_MAX_PAGES))]
    finally:
        pdf.close()


# ---------------------------------------------------------------- resumes

_MON = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?"
_D = rf"(?:{_MON}\s*'?\d{{4}}|\d{{1,2}}/\d{{4}}|\d{{4}}-\d{{2}}|\d{{4}})"
_SPAN = re.compile(rf"(?P<s>{_D})\s*(?:-|–|—|to)\s*(?P<e>{_D}|present|current|now|till\s*date|ongoing)", re.IGNORECASE)
_MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
_SECTIONS = {
    "experience": r"(?:work|professional|employment)?\s*(?:experience|history|employment)",
    "education": r"education|qualifications?|academics?",
    "skills": r"(?:technical|key|core)?\s*skills|competencies",
    "certifications": r"certifications?|certificates|courses|training",
    "projects": r"projects?",
}
_ROLE_WORDS = re.compile(r"engineer|developer|analyst|manager|executive|assistant|consultant|designer|officer|lead|"
                         r"intern|associate|specialist|coordinator|accountant|nurse|teacher|lecturer|administrator|"
                         r"architect|tester|scientist|director|head|clerk|representative|supervisor|trainee|programmer",
                         re.IGNORECASE)
_DEGREE = re.compile(r"\b(?:b\.?\s?tech|b\.?\s?e\b|b\.?\s?com|b\.?\s?sc|b\.?\s?a\b|bba|bca|mba|mca|m\.?\s?tech|m\.?\s?sc|"
                     r"m\.?\s?com|m\.?\s?a\b|ph\.?\s?d|diploma|bachelor|master|12th|10th|hsc|ssc)", re.IGNORECASE)


def _norm_date(v: str) -> str:
    v = v.strip().lower()
    if re.match(r"present|current|now|till|ongoing", v):
        return "Present"
    m = re.match(rf"({_MON})\s*'?(\d{{4}})", v)
    if m:
        return f"{m.group(2)}-{_MONTHS[m.group(1)[:3]]:02d}"
    m = re.match(r"(\d{1,2})/(\d{4})", v)
    if m:
        return f"{m.group(2)}-{int(m.group(1)):02d}"
    return v  # YYYY-MM or YYYY already


def _section_of(line: str) -> Optional[str]:
    s = line.strip().strip(":").strip()
    if len(s) > 40:
        return None
    for key, pat in _SECTIONS.items():
        if re.fullmatch(pat, s, re.IGNORECASE):
            return key
    return None


def _split_role_company(header: str) -> Tuple[Optional[str], Optional[str]]:
    header = header.strip(" ,|-–—:()")
    m = re.match(r"(.+?)\s+at\s+(.+)", header, re.IGNORECASE)
    if m:
        return m.group(1).strip(), m.group(2).strip(" ,|")
    parts = [p.strip() for p in re.split(r"\s*[|,–—]\s*|\s+-\s+", header) if p.strip()]
    if len(parts) < 2:
        return None, None
    a, b = parts[0], parts[1]
    if _ROLE_WORDS.search(a) and not _ROLE_WORDS.search(b):
        return a, b
    if _ROLE_WORDS.search(b) and not _ROLE_WORDS.search(a):
        return b, a
    return None, None  # ambiguous -> let the model decide


def parse_resume_text(text: str) -> Tuple[Optional[Dict[str, Any]], str]:
    lines = [ln.strip(" •·\t") for ln in text.splitlines()]
    lines = [ln for ln in lines if ln]
    if not lines:
        return None, "empty"
    section, sections = None, {k: [] for k in _SECTIONS}
    for ln in lines:
        s = _section_of(ln)
        if s:
            section = s
            continue
        inline = re.match(r"(skills|certifications?)\s*:\s*(.+)", ln, re.IGNORECASE)
        if inline:
            sections["skills" if inline.group(1).lower() == "skills" else "certifications"].append(inline.group(2))
            continue
        if section:
            sections[section].append(ln)
    if not sections["experience"]:
        return None, "no experience section"
    jobs, problems, prev = [], [], ""
    for ln in sections["experience"]:
        m = _SPAN.search(ln)
        if not m:
            prev = ln
            continue
        header = (ln[:m.start()] + " " + ln[m.end():]).strip()
        role, company = _split_role_company(header if len(header) > 3 else prev)
        if not (role and company) and header and prev:
            role, company = _split_role_company(f"{prev} | {header}")
        if not (role and company):
            problems.append(f"unclear job line '{ln[:40]}'")
            continue
        jobs.append({"company": company[:80], "role": role[:80], "start": _norm_date(m.group("s")), "end": _norm_date(m.group("e"))})
        prev = ""
    skills = [s.strip() for ln in sections["skills"] for s in re.split(r"[,;|•·]", ln) if 1 < len(s.strip()) <= 40]
    if problems:
        return None, "; ".join(problems[:3])
    if not jobs:
        return None, "no dated jobs found"
    if not skills:
        return None, "no skills found"
    education = []
    for ln in sections["education"]:
        if _DEGREE.search(ln):
            y = re.findall(r"\b(?:19|20)\d{2}\b", ln)
            education.append({"degree": re.sub(r"\b(?:19|20)\d{2}\b", "", ln).strip(" ,|-–()")[:120],
                              "institution": None, "year": y[-1] if y else None})
    first = lines[0]
    name = first if (re.fullmatch(r"[A-Za-z][A-Za-z.' ]{2,50}", first) and 2 <= len(first.split()) <= 4) else None
    brk = next((ln for ln in lines if re.search(r"career break|maternity|caregiving|sabbatical", ln, re.IGNORECASE)), None)
    return {"isResume": True, "name": name, "headline": None, "education": education[:6], "employment": jobs[:15],
            "skills": list(dict.fromkeys(skills))[:40],
            "certifications": [c.strip() for ln in sections["certifications"] for c in re.split(r"[,;|]", ln) if c.strip()][:15],
            "projects": [p[:120] for p in sections["projects"]][:10],
            "breakReason": brk[:160] if brk else None}, ""
