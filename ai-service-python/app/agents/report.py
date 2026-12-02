"""Health Report Analyzer + Reminder Planner agent.

Context (sent by Spring, scoped to the logged-in user): profile, reminders[], reports[] (saved summaries), today, tz.
The analysed report itself is placed in the conversation (see analyze()) so follow-up questions can use it.
Safety: explains results in plain language; never diagnoses, never changes medicines/doses; always defers to the doctor.
"""
from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta
from typing import Any, Dict

from app.agents.base import AgentRunner, AgentSpec, Tool

REMINDER_TYPES = {"MEDICINE", "TEST", "APPOINTMENT", "OTHER"}
REPEATS = {"NONE", "DAILY", "WEEKLY"}
_LOCAL_DT = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")
_TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
_DAILY = re.compile(r"\b(daily|every\s*day|each\s*day|once\s*a\s*day|twice\s*a\s*day|every\s*morning|every\s*night|at\s*bedtime)\b", re.I)
_WEEKLY = re.compile(r"\b(weekly|every\s*week|once\s*a\s*week)\b", re.I)


def get_my_reminders(ctx, _args):
    return {"reminders": [{"title": r.get("title"), "type": r.get("type"), "repeat": r.get("repeatRule"),
                           "nextDueAt": r.get("nextDueAt"), "active": r.get("active")}
                          for r in (ctx.get("reminders") or [])][:30]}


def get_my_saved_reports(ctx, _args):
    out = []
    for r in (ctx.get("reports") or [])[:5]:
        try:
            tests = json.loads(r.get("testsJson") or "[]")
        except (TypeError, ValueError):
            tests = []
        out.append({"title": r.get("title"), "reportDate": r.get("reportDate"),
                    "abnormal": [{"name": t.get("name"), "value": t.get("value"), "unit": t.get("unit"), "status": t.get("status")}
                                 for t in tests if t.get("status") in ("LOW", "HIGH")]})
    return {"reports": out, "note": None if out else "No saved reports yet."}


def propose_reminder(ctx, args):
    """Validates and NORMALISES the model's suggestion in code: relative dates are computed here (models are
    unreliable at date arithmetic) and repeat is made consistent with the wording ("daily" -> DAILY)."""
    title = str(args.get("title") or "").strip()[:120]
    if not title:
        raise ValueError("title is required")
    rtype = str(args.get("type") or "OTHER").upper()
    repeat = str(args.get("repeat") or "NONE").upper()
    notes = str(args.get("notes") or "")[:300]
    if rtype not in REMINDER_TYPES:
        raise ValueError(f"type must be one of {sorted(REMINDER_TYPES)}")
    if repeat not in REPEATS:
        raise ValueError(f"repeat must be one of {sorted(REPEATS)}")
    today = date.fromisoformat(str(ctx.get("today") or date.today().isoformat()))

    after_days = int(args.get("after_days") or 0) + 7 * int(args.get("after_weeks") or 0)
    if after_days or args.get("time"):
        t = str(args.get("time") or "09:00").strip()
        if not _TIME.match(t):
            raise ValueError("time must be HH:MM (24h)")
        if after_days < 0 or after_days > 730:
            raise ValueError("after_days/after_weeks out of range")
        due = f"{(today + timedelta(days=after_days)).isoformat()}T{t}"
    else:
        due = str(args.get("first_due_local") or "").strip()
        if not _LOCAL_DT.match(due):
            raise ValueError("Give time (HH:MM) with after_days/after_weeks, or first_due_local as YYYY-MM-DDTHH:MM")
    datetime.strptime(due, "%Y-%m-%dT%H:%M")  # validates calendar values
    if due[:10] < today.isoformat():
        raise ValueError("The reminder date must not be in the past")

    wording = f"{title} {notes}"
    if repeat == "NONE" and _DAILY.search(wording):
        repeat = "DAILY"
    elif repeat == "NONE" and _WEEKLY.search(wording):
        repeat = "WEEKLY"
    return {"title": title, "reminderType": rtype, "repeat": repeat, "firstDueLocal": due, "notes": notes}


TOOLS = [
    Tool("get_my_reminders", "List the user's existing reminders (avoid creating duplicates).",
         {"type": "object", "properties": {}}, get_my_reminders),
    Tool("get_my_saved_reports", "The user's previously saved reports with their out-of-range results (for comparisons).",
         {"type": "object", "properties": {}}, get_my_saved_reports),
    Tool("propose_reminder",
         "Show the user a reminder to approve (medicine, repeat test, appointment). NOT saved until the user presses Add. "
         "Only propose reminders that the report's advice or the user explicitly asks for.",
         {"type": "object", "properties": {
             "title": {"type": "string", "description": "e.g. 'Iron tablet' or 'Repeat CBC test'"},
             "type": {"type": "string", "enum": sorted(REMINDER_TYPES)},
             "time": {"type": "string", "description": "HH:MM 24h local time, e.g. 14:00"},
             "after_days": {"type": "integer", "description": "Days from today (0 = today). Use for 'after N days'."},
             "after_weeks": {"type": "integer", "description": "Weeks from today. Use for 'after N weeks'."},
             "first_due_local": {"type": "string", "description": "Only for an exact date printed on the report: YYYY-MM-DDTHH:MM"},
             "repeat": {"type": "string", "enum": sorted(REPEATS)},
             "notes": {"type": "string"}},
          "required": ["title", "type", "time", "repeat"]},
         propose_reminder, is_proposal=True),
]


def system_prompt(ctx: Dict[str, Any]) -> str:
    p = ctx.get("profile") or {}
    return f"""You help a woman understand her medical/lab reports and plan reminders. Life stage: {p.get('lifeSituation') or 'unknown'}.
Today is {ctx.get('today') or date.today().isoformat()} (user's local date).

STRICT SAFETY RULES
- You are NOT a doctor. Never diagnose, never say a condition is present or absent, never suggest starting, stopping or changing
  any medicine or dose. Explain what each test generally measures and what "low/high versus the report's range" means.
- Do NOT name diseases or conditions (for example anaemia, hypothyroidism, diabetes, infection), not even as
  possibilities, and do not guess causes. Say only what the test measures and that the value is below/above the report's range;
  her doctor will interpret it.
- Use ONLY the statuses provided (LOW/NORMAL/HIGH/UNKNOWN); they were computed from the report's own ranges. Do not re-judge values.
- If needsPromptAttention is true, include this exact sentence once and do not soften it elsewhere (never say "at your next visit"):
  "Some results are far outside the range. Please contact your doctor soon."
- Never mention internal field names (status, needsPromptAttention, farOutOfRange) or "the system". Do not claim a range is
  specific to pregnancy unless the report says so.
- If the user mentions severe symptoms (heavy bleeding, chest pain, fainting, severe headache, reduced baby movement), tell them
  to seek emergency care immediately.
- Always end with a short reminder to discuss the results with her doctor.

REMINDERS
- When the report advice includes a medicine schedule, repeat test or follow-up visit, call propose_reminder for each
  (check get_my_reminders first to avoid duplicates). Do not calculate dates yourself: use after_days / after_weeks with a time
  (e.g. 'repeat after 4 weeks' -> after_weeks=4, time=09:00; a daily medicine starting today -> after_days=0, repeat=DAILY).
  Sensible times: 'morning' 08:00, 'after lunch' 14:00, 'night' 21:00. Never say a reminder is saved; tell her to press Add.

STYLE
- Warm, calm, simple language; short bullets; under 220 words. Never mention tool names. Never invent tests or values.
- Do NOT use tables or headings: the user already sees a results table. Explain only the LOW/HIGH results, then the advice."""


UPLOAD_MARKER = "I uploaded a medical report."


def _display_user(text: str) -> str:
    return "📄 Uploaded a report" if text.startswith(UPLOAD_MARKER) else text


report_agent = AgentRunner(AgentSpec(name="report", system_prompt=system_prompt, tools=TOOLS, display_user=_display_user))


def analysis_message(report: Dict[str, Any]) -> str:
    """User turn that puts the extracted report into the conversation memory for follow-up questions."""
    compact = {k: report.get(k) for k in ("reportType", "reportDate", "labName", "advice", "abnormalCount", "needsPromptAttention")}
    compact["tests"] = [{k: t.get(k) for k in ("name", "value", "unit", "reference", "status")} for t in report.get("tests", [])]
    return (f"{UPLOAD_MARKER} Here is the extracted data (statuses computed from the report's own ranges):\n"
            f"{json.dumps(compact, ensure_ascii=False)}\n"
            "Please explain it simply and suggest reminders if the advice calls for them.")


URGENT_SENTENCE = "Some results are far outside the range. Please contact your doctor soon."
_SOFT_TIMING = re.compile(r"\s*(at|during|before)\s+your\s+next\s+(visit|appointment|check[- ]?up|consultation)(\s+or\s+sooner(\s+if[^.]*)?)?", re.I)


def enforce_urgency(reply: str, report: Dict[str, Any]) -> str:
    """Code-level safety net: when results are far out of range, the reply must not suggest waiting."""
    if not report.get("needsPromptAttention"):
        return reply
    fixed = _SOFT_TIMING.sub(" soon", reply)
    if URGENT_SENTENCE.lower() not in fixed.lower():
        fixed = f"{fixed.rstrip()}\n\n{URGENT_SENTENCE}"
    return fixed
