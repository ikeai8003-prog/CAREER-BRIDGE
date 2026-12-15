"""Health report agent (single file): report -> JSON -> flags in code -> JSON explanation -> validated answer.

LangGraph pipeline:  extract -> explain -> validate -> compose
- extract : PDF text or photo/scanned PDF (NVIDIA vision) -> JSON tests; LOW/NORMAL/HIGH computed in code.
- explain : NVIDIA returns JSON: plain meaning of each out-of-range test, questions for the doctor, reminders.
- validate: code enforces safety on that JSON: no condition names, no medicine/dose advice, reminders normalised
            (dates computed in code, "daily" -> DAILY), urgent wording when results are far out of range.
- compose : reply built in code; saved to the Health Assistant's memory for follow-up questions.
Files are processed in memory only. Nothing is saved without the user's approval. Not a diagnosis.
"""
from __future__ import annotations

import json
import re
from datetime import date
from typing import Any, Dict, List, TypedDict

from langgraph.graph import END, START, StateGraph

from app.agents import health_safety as hs
from app.agents import report_extract as rx
from app.agents.base import remember
from app.agents.report import URGENT_SENTENCE, propose_reminder
from app.config import settings

EXPLAIN_PROMPT = """You explain lab results to a woman in simple, calm language. You are NOT a doctor.
Using ONLY the JSON below (statuses were computed from the report's own ranges), return JSON only:
{"overview": string (1-2 sentences),
 "explanations": [{"test": string, "meaning": string}] (one per LOW/HIGH test: what the test measures and that it is
     below/above the report's range. Do NOT name diseases or conditions, do NOT guess causes, do NOT suggest medicines or doses),
 "questionsForDoctor": [string] (max 3),
 "reminders": [{"title": string, "type": "MEDICINE"|"TEST"|"APPOINTMENT"|"OTHER", "after_days": int, "after_weeks": int,
     "time": "HH:MM", "repeat": "NONE"|"DAILY"|"WEEKLY", "notes": string}] (only what the report's advice says)}"""

# Words that would turn an explanation into a diagnosis or treatment advice; such sentences are dropped in code.
_UNSAFE = re.compile(r"\b(anaemi|anemi|hypothyroid|hyperthyroid|diabet|infection|deficien|disease|disorder|syndrome|"
                     r"cancer|tumou?r|you have|you may have|indicat|suggests?|could mean|may mean|sign of|caused by|due to|diagnos|"
                     r"take \d|increase (your|the) dose|"
                     r"stop taking|start taking)\w*", re.I)


class State(TypedDict, total=False):
    data: bytes
    content_type: str
    today: str
    report: Dict[str, Any]
    explanation: Dict[str, Any]
    safe: Dict[str, Any]
    reply: str


def safe_sentences(text: str) -> str:
    """Keep only sentences without diagnosis/treatment wording (pure, unit-tested)."""
    parts = re.split(r"(?<=[.!?])\s+", str(text or "").strip())
    return " ".join(p for p in parts if p and not _UNSAFE.search(p)).strip()


_MED = re.compile(r"\b(tablet|capsule|syrup|injection|supplement|drops)\b", re.I)
_AFTER = re.compile(r"\b(?:after|in|within)\s+(\d{1,3})\s*(day|week|month)s?\b", re.I)
_FOLLOW = re.compile(r"\b(repeat|recheck|re-check|follow[- ]?up|review|retest|re-test|visit|consult)\b", re.I)


def reminders_from_advice(advice: str | None) -> List[Dict[str, Any]]:
    """Reminder suggestions read directly from the report's advice text (deterministic, unit-tested)."""
    out = []
    for sentence in re.split(r"(?<=[.!?;])\s+", str(advice or "")):
        s = sentence.strip().rstrip(".")
        if not s:
            continue
        low = s.lower()
        if _MED.search(s):
            time = "14:00" if "lunch" in low else "21:00" if ("night" in low or "dinner" in low or "bed" in low) else "08:00"
            out.append({"title": s[:60], "type": "MEDICINE", "after_days": 0, "time": time, "repeat": "NONE", "notes": s})
        m = _AFTER.search(s)
        if m and _FOLLOW.search(s):
            n, unit = int(m.group(1)), m.group(2).lower()
            days = n * (7 if unit == "week" else 30 if unit == "month" else 1)
            kind = "APPOINTMENT" if re.search(r"visit|consult|review|follow", low) else "TEST"
            out.append({"title": s[:60], "type": kind, "after_days": days, "time": "09:00", "repeat": "NONE", "notes": s})
    return out


def extract(state: State) -> State:
    return {"report": rx.extract_report(state["data"], state.get("content_type") or "")}


def explain(state: State) -> State:
    r = state["report"]
    facts = {"reportType": r.get("reportType"), "advice": r.get("advice"),
             "tests": [{k: t.get(k) for k in ("name", "value", "unit", "reference", "status")} for t in r["tests"]]}
    if not any(t.get("status") in ("LOW", "HIGH") for t in r["tests"]):
        # Nothing outside the printed ranges: no model call needed (reminders still come from the advice text).
        return {"explanation": {"overview": "All results are within the ranges printed on your report.",
                                "explanations": [], "questionsForDoctor": [], "reminders": []}}
    out = rx.ask_model(f"{EXPLAIN_PROMPT}\nToday is {state.get('today') or date.today().isoformat()}.\n\nJSON:\n{json.dumps(facts, ensure_ascii=False)}")
    return {"explanation": out}


def validate(state: State) -> State:
    r, e = state["report"], state.get("explanation") or {}
    flagged = {t["name"].lower(): t for t in r["tests"] if t.get("status") in ("LOW", "HIGH")}
    explanations = []
    for x in e.get("explanations") or []:
        if not isinstance(x, dict):
            continue
        t = flagged.get(str(x.get("test") or "").lower())
        meaning = safe_sentences(x.get("meaning"))
        if t and meaning:  # only tests that are really flagged; status always from code
            explanations.append({"test": t["name"], "status": t["status"], "meaning": meaning[:400]})
    for name, t in flagged.items():  # every flagged test is mentioned, even if the model skipped it
        if not any(x["test"].lower() == name for x in explanations):
            explanations.append({"test": t["name"], "status": t["status"],
                                 "meaning": f"This result is {'below' if t['status'] == 'LOW' else 'above'} the range printed on your report."})
    reminders = []
    ctx = {"today": state.get("today") or date.today().isoformat()}
    # the report's own advice wins; the model's suggestions are only a fallback
    suggestions = reminders_from_advice(r.get("advice")) or (e.get("reminders") or [])
    for x in suggestions[:5] if r.get("advice") else []:
        try:
            reminders.append({**propose_reminder(ctx, x if isinstance(x, dict) else {}), "type": "propose_reminder"})
        except (ValueError, TypeError):
            continue  # invalid reminder suggestions are dropped, never guessed
    return {"safe": {"overview": safe_sentences(e.get("overview"))[:400],
                     "explanations": explanations,
                     "questions": [q for q in (safe_sentences(q)[:200] for q in (e.get("questionsForDoctor") or [])[:3]) if q],
                     "reminders": reminders}}


def compose(state: State) -> State:
    r, s = state["report"], state["safe"]
    lines = []
    if r.get("needsPromptAttention"):
        lines.append(f"**{URGENT_SENTENCE}**\n")
    lines.append(s["overview"] or (f"{r['abnormalCount']} of {len(r['tests'])} results are outside the report's range."
                                   if r["abnormalCount"] else "All results with a printed range are within it."))
    if s["explanations"]:
        lines += ["\n**Results outside the range**"] + [f"- **{x['test']}** ({x['status'].lower()}): {x['meaning']}" for x in s["explanations"]]
    if r.get("advice"):
        lines += ["\n**Advice on your report**", r["advice"]]
    if s["questions"]:
        lines += ["\n**Questions for your doctor**"] + [f"- {q}" for q in s["questions"]]
    if s["reminders"]:
        lines.append("\nI suggested reminders below. Press **Add reminder** for the ones you want.")
    lines.append("\nThis is not a diagnosis. " + hs.DISCLAIMERS["lab"])
    return {"reply": "\n".join(lines)}


def _build():
    g = StateGraph(State)
    for name, fn in (("extract", extract), ("explain", explain), ("validate", validate), ("compose", compose)):
        g.add_node(name, fn)
    g.add_edge(START, "extract")
    g.add_edge("extract", "explain")
    g.add_edge("explain", "validate")
    g.add_edge("validate", "compose")
    g.add_edge("compose", END)
    return g.compile()


PIPELINE = _build()


def analyze_report(user_id: str, data: bytes, content_type: str, today: str | None = None) -> Dict[str, Any]:
    s = PIPELINE.invoke({"data": data, "content_type": content_type, "today": today or date.today().isoformat()})
    result = {"report": s["report"], "reply": s["reply"], "proposals": s["safe"]["reminders"],
              "toolsUsed": ["extract_report", "explain_results"]}
    try:
        from app.agents.report import analysis_message, report_agent
        remember(report_agent, user_id, analysis_message(s["report"]), s["reply"])
    except Exception:
        pass
    return result
