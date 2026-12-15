"""Career analysis agent (single file): resume -> JSON -> validated JSON + gaps in code -> JSON advice -> answer.

LangGraph pipeline:  extract -> analyse -> advise -> compose
- extract : read PDF / DOCX / TXT text, or a photo/scanned PDF with the NVIDIA vision model; NVIDIA returns JSON.
- analyse : validate the JSON in code; career gaps are computed in code (overlapping jobs merged, unclear dates
            reported as unknown, never guessed).
- advise  : NVIDIA turns the validated JSON into JSON advice (skills, roadmap, roles) using only facts from it.
- compose : the reply text is built in code from the advice JSON, then saved into the Career Mentor's memory.
Files are processed in memory only. Nothing is saved without the user's approval.
"""
from __future__ import annotations

import io
import json
import re
from datetime import date
from typing import Any, Dict, List, Optional, Tuple, TypedDict

from langgraph.graph import END, START, StateGraph

import logging

from app.agents import local_extract as lx
from app.agents import report_extract as rx
from app.agents.base import remember
from app.config import settings

log = logging.getLogger(__name__)

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
ALLOWED = rx.IMAGE_TYPES | {rx.PDF_TYPE, DOCX, "text/plain"}

EXTRACT_PROMPT = """Extract this resume as JSON only:
{"isResume": bool, "name": string|null, "headline": string|null,
 "education": [{"degree": string, "institution": string|null, "year": string|null}],
 "employment": [{"company": string, "role": string, "start": "YYYY-MM"|"YYYY"|null, "end": "YYYY-MM"|"YYYY"|"Present"|null}],
 "skills": [string], "certifications": [string], "projects": [string], "breakReason": string|null}
Copy facts exactly. Never invent. Use null when unknown. Do not include phone, email or address."""

ADVICE_PROMPT = """You are a career comeback advisor for women returning after a break. Using ONLY the JSON facts below,
return JSON only:
{"summary": string (2 sentences, warm, strengths-first),
 "strengths": [string] (max 4, each tied to a fact),
 "skillsToUpdate": [{"skill": string, "why": string, "priority": "High"|"Medium"|"Low"}] (max 5, relevant to their field),
 "roadmap": [{"phase": "Days 1-30"|"Days 31-60"|"Days 61-90", "actions": [string]}] (3 phases, max 3 actions each),
 "roles": [string] (max 4 realistic roles),
 "gapAnswer": string (a 2-3 sentence honest way to explain the break in an interview; omit if no break)}
Speak directly to the person as "you" (never "she", "he" or their name).
Never claim skills or experience that are not in the facts."""


class State(TypedDict, total=False):
    data: bytes
    content_type: str
    raw: Dict[str, Any]
    profile: Dict[str, Any]
    gaps: Dict[str, Any]
    advice: Dict[str, Any]
    reply: str


# ---------------------------------------------------------------- dates & gaps (pure, unit-tested)

def parse_month(v: Any, today: date) -> Tuple[Optional[Tuple[int, int]], bool]:
    """Returns ((year, month), exact). Year-only dates are approximate and never create gaps on their own."""
    s = str(v or "").strip().lower()
    if s in ("present", "current", "currently", "now", "till date", "to date"):
        return (today.year, today.month), True
    m = re.fullmatch(r"(\d{4})[-/](\d{1,2})", s)
    if m and 1 <= int(m.group(2)) <= 12:
        return (int(m.group(1)), int(m.group(2))), True
    m = re.fullmatch(r"(\d{4})", s)
    if m:
        return (int(m.group(1)), 6), False
    return None, False


def months(a: Tuple[int, int], b: Tuple[int, int]) -> int:
    return (b[0] - a[0]) * 12 + (b[1] - a[1])


def compute_gaps(employment: List[Dict[str, Any]], today: Optional[date] = None) -> Dict[str, Any]:
    today = today or date.today()
    spans, unclear = [], []
    for job in employment:
        s, s_exact = parse_month(job.get("start"), today)
        e, e_exact = parse_month(job.get("end"), today)
        if not s or not e or months(s, e) < 0:
            unclear.append(job.get("company") or job.get("role") or "a job")
            continue
        spans.append({"start": s, "end": e, "exact": s_exact and e_exact, "company": job.get("company")})
    spans.sort(key=lambda x: x["start"])
    merged: List[Dict[str, Any]] = []
    for sp in spans:  # overlapping or back-to-back jobs are one continuous period
        if merged and months(merged[-1]["end"], sp["start"]) <= 1:
            last = merged[-1]
            if months(last["end"], sp["end"]) > 0:
                last["end"] = sp["end"]
            last["exact"] = last["exact"] and sp["exact"]
            last["company"] = sp["company"]
        else:
            merged.append(dict(sp))
    gaps = []
    for a, b in zip(merged, merged[1:]):
        g = months(a["end"], b["start"]) - 1
        if g >= 3 and a["exact"] and b["exact"]:
            gaps.append({"after": a["company"], "before": b["company"], "months": g})
    current = None
    if merged:
        g = months(merged[-1]["end"], (today.year, today.month)) - 1
        if g >= 3:
            current = {"months": g, "approximate": not merged[-1]["exact"]}
    return {"pastGaps": gaps, "currentBreak": current, "unclearDates": unclear}


# ---------------------------------------------------------------- nodes

def _text_of(data: bytes, ct: str) -> Tuple[Optional[str], List[str]]:
    """Text when available, otherwise images for the vision model."""
    if ct == "text/plain":
        return data.decode("utf-8", errors="ignore"), []
    if ct == DOCX or data[:2] == b"PK":
        from docx import Document
        try:
            doc = Document(io.BytesIO(data))
        except Exception:
            raise rx.ExtractionError("Could not open the Word file.")
        return "\n".join(p.text for p in doc.paragraphs), []
    if ct == rx.PDF_TYPE or data[:5] == b"%PDF-":
        text, _ = rx._pdf_text(data)
        return (text, []) if len(text) >= rx.MIN_TEXT_CHARS else (None, rx._pdf_page_images(data))
    if ct in rx.IMAGE_TYPES:
        return None, rx._image_pages(data)
    raise rx.ExtractionError("Please upload a PDF, Word (.docx), text file or photo of your resume.")


def extract(state: State) -> State:
    data, ct = state["data"], (state.get("content_type") or "").lower()
    if not data:
        raise rx.ExtractionError("The file is empty.")
    if len(data) > rx.MAX_BYTES:
        raise rx.ExtractionError("File is larger than 10 MB.")
    text, images = _text_of(data, ct)
    if text is not None:
        if len(text.strip()) < 40:
            raise rx.ExtractionError("No readable text was found in this file.")
        raw, why = lx.parse_resume_text(text)
        if raw is None:
            log.info("Local resume parse not used (%s); asking the model", why)
            raw = rx.ask_model(f"{EXTRACT_PROMPT}\n\nRESUME:\n{text[:15000]}")
    else:
        raw = rx.ask_model([{"type": "text", "text": EXTRACT_PROMPT}] +
                         [{"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b}"}} for b in images])
    raw["_engine"] = raw.pop("_provider", "local")
    return {"raw": raw}


def _strs(v: Any, n: int, size: int = 80) -> List[str]:
    return [str(x).strip()[:size] for x in (v or []) if isinstance(x, (str, int, float)) and str(x).strip()][:n]


def analyse(state: State) -> State:
    raw = state.get("raw") or {}
    if raw.get("isResume") is False:
        raise rx.ExtractionError("This doesn't look like a resume.")
    jobs = [{"company": str(j.get("company") or "")[:120], "role": str(j.get("role") or "")[:120],
             "start": j.get("start"), "end": j.get("end")}
            for j in (raw.get("employment") or []) if isinstance(j, dict) and (j.get("company") or j.get("role"))][:20]
    edu = [{"degree": str(e.get("degree") or "")[:120], "institution": (str(e["institution"])[:120] if e.get("institution") else None),
            "year": (str(e["year"])[:10] if e.get("year") else None)}
           for e in (raw.get("education") or []) if isinstance(e, dict) and e.get("degree")][:8]
    profile = {"name": (str(raw["name"])[:80] if raw.get("name") else None),
               "headline": (str(raw["headline"])[:150] if raw.get("headline") else None),
               "employment": jobs, "education": edu, "skills": _strs(raw.get("skills"), 40, 60),
               "certifications": _strs(raw.get("certifications"), 15, 120), "projects": _strs(raw.get("projects"), 10, 150),
               "breakReason": (str(raw["breakReason"])[:200] if raw.get("breakReason") else None)}
    if not jobs and not edu and not profile["skills"]:
        raise rx.ExtractionError("No work history, education or skills were found in this resume.")
    return {"profile": profile, "gaps": compute_gaps(jobs)}


def advise(state: State) -> State:
    facts = json.dumps({"resume": state["profile"], "careerGaps": state["gaps"]}, ensure_ascii=False)
    a = rx.ask_model(f"{ADVICE_PROMPT}\n\nFACTS:\n{facts}")
    pri = {"High", "Medium", "Low"}
    advice = {
        "summary": str(a.get("summary") or "")[:500],
        "strengths": _strs(a.get("strengths"), 4, 200),
        "skillsToUpdate": [{"skill": str(s.get("skill"))[:60], "why": str(s.get("why") or "")[:200],
                            "priority": s.get("priority") if s.get("priority") in pri else "Medium"}
                           for s in (a.get("skillsToUpdate") or []) if isinstance(s, dict) and s.get("skill")][:5],
        "roadmap": [{"phase": str(p.get("phase") or f"Phase {i + 1}")[:20], "actions": _strs(p.get("actions"), 3, 200)}
                    for i, p in enumerate(a.get("roadmap") or []) if isinstance(p, dict)][:3],
        "roles": _strs(a.get("roles"), 4, 80),
        "gapAnswer": (str(a["gapAnswer"])[:600] if a.get("gapAnswer") and state["gaps"].get("currentBreak") else None),
    }
    if not advice["summary"]:
        raise rx.ExtractionError("Could not prepare advice for this resume. Please try again.")
    return {"advice": advice}


def compose(state: State) -> State:
    a, g = state["advice"], state["gaps"]
    lines = [a["summary"]]
    if g.get("currentBreak"):
        m = g["currentBreak"]["months"]
        lines.append(f"\nCareer break: about {m // 12} year(s) {m % 12} month(s)" + (" (approximate)" if g["currentBreak"]["approximate"] else "") + ".")
    if a["strengths"]:
        lines += ["\n**Your strengths**"] + [f"- {s}" for s in a["strengths"]]
    if a["skillsToUpdate"]:
        lines += ["\n**Skills to refresh**"] + [f"- **{s['skill']}** ({s['priority']}): {s['why']}" for s in a["skillsToUpdate"]]
    if a["roles"]:
        lines.append("\n**Roles to consider:** " + ", ".join(a["roles"]))
    if a["gapAnswer"]:
        lines += ["\n**Explaining your break**", a["gapAnswer"]]
    if g.get("unclearDates"):
        lines.append("\nSome dates were unclear (" + ", ".join(g["unclearDates"][:3]) + "), so gaps around them were not counted.")
    lines.append("\nPress **Save roadmap to Passport** to keep the 90-day plan.")
    return {"reply": "\n".join(lines)}


def _build():
    g = StateGraph(State)
    for name, fn in (("extract", extract), ("analyse", analyse), ("advise", advise), ("compose", compose)):
        g.add_node(name, fn)
    g.add_edge(START, "extract")
    g.add_edge("extract", "analyse")
    g.add_edge("analyse", "advise")
    g.add_edge("advise", "compose")
    g.add_edge("compose", END)
    return g.compile()


PIPELINE = _build()
UPLOAD_MARKER = "I uploaded my resume."


def analyze_resume(user_id: str, data: bytes, content_type: str) -> Dict[str, Any]:
    """Run the pipeline. A failing step raises (ExtractionError / AgentNotConfigured) and stops the flow."""
    s = PIPELINE.invoke({"data": data, "content_type": content_type})
    result = {"profile": s["profile"], "gaps": s["gaps"], "advice": s["advice"], "reply": s["reply"],
              "extractedBy": s["raw"].get("_engine", "local")}
    try:
        from app.agents.career import career_agent
        facts = json.dumps({k: result[k] for k in ("profile", "gaps", "advice")}, ensure_ascii=False)[:8000]
        remember(career_agent, user_id, f"{UPLOAD_MARKER} Extracted data (verified):\n{facts}", s["reply"])
    except Exception:
        pass  # memory is a convenience; the analysis itself succeeded
    return result
