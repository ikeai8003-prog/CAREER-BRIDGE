import io
import re
from typing import Any, Dict, List

from pypdf import PdfReader
from docx import Document

from app.services.nlp_skills import (
    estimate_experience_years,
    extract_skills_from_text,
    infer_seniority,
)

SECTION_HEADERS = [
    "experience", "work experience", "employment", "education",
    "skills", "technical skills", "projects", "certifications",
    "summary", "objective", "achievements", "volunteering",
]


def extract_text_from_bytes(content: bytes, filename: str, content_type: str = "") -> str:
    lower_name = (filename or "").lower()
    if lower_name.endswith(".pdf") or "pdf" in (content_type or "").lower():
        try:
            reader = PdfReader(io.BytesIO(content))
            pages = [page.extract_text() or "" for page in reader.pages]
            return "\n".join(pages).strip()
        except Exception:
            pass

    if lower_name.endswith(".docx") or "wordprocessingml" in (content_type or "").lower():
        try:
            docx_file = Document(io.BytesIO(content))
            paragraphs = [p.text for p in docx_file.paragraphs if p.text.strip()]
            for table in docx_file.tables:
                for row in table.rows:
                    paragraphs.append(" | ".join(cell.text.strip() for cell in row.cells if cell.text.strip()))
            return "\n".join(paragraphs).strip()
        except Exception:
            pass

    # Fallback plain text decoding for .txt, legacy .doc strings, etc.
    decoded = content.decode("utf-8", errors="ignore")
    cleaned = re.sub(r"[^\x20-\x7E\r\n\t]", " ", decoded)
    return re.sub(r"[ \t]{2,}", " ", cleaned).strip()


def parse_resume_bytes(content: bytes, filename: str, mime_type: str = "") -> Dict[str, Any]:
    text = extract_text_from_bytes(content, filename, mime_type)
    extracted_skills, skill_categories = extract_skills_from_text(text)
    years = estimate_experience_years(text)
    seniority = infer_seniority(years, len(extracted_skills))

    emails = list(dict.fromkeys(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)))[:5]
    phones = list(dict.fromkeys(re.findall(r"(?:\+?\d[\d\s\-]{8,14}\d)", text)))[:5]

    education_hints: List[str] = []
    for edu_pattern in [
        r"\b(B\.?Tech|B\.?E\.?|M\.?Tech|M\.?Sc|B\.?Sc|MBA|MCA|BCA|Ph\.?D|Bachelor|Master)[^\n,]{0,60}"
    ]:
        for m in re.finditer(edu_pattern, text, flags=re.IGNORECASE):
            val = m.group(0).strip()
            if val not in education_hints:
                education_hints.append(val)
            if len(education_hints) >= 5:
                break

    lowered = text.lower()
    sections = [h.title() for h in SECTION_HEADERS if re.search(rf"\b{re.escape(h)}\b", lowered)]

    preview = text[:500].strip()
    summary = (
        f"Detected {len(extracted_skills)} domain skills ({seniority})"
        + (f" with ~{years} yrs experience." if years else ".")
    )

    return {
        "fileName": filename,
        "mimeType": mime_type or "application/octet-stream",
        "extractedTextPreview": preview,
        "textPreview": preview,
        "fullTextLength": len(text),
        "extractedSkills": extracted_skills,
        "skillCategories": skill_categories,
        "emails": emails,
        "phones": phones,
        "educationHints": education_hints,
        "experienceYearsEstimate": years,
        "sectionsDetected": sections,
        "seniorityHint": seniority,
        "summarySuggestion": summary,
        "modelVersion": "pypdf-docx-nlp-v1",
    }
