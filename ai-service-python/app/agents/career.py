"""Career Guidance, Planner & Mentor agent.

Context (sent by Spring, scoped to the logged-in user):
  profile, passport[], applications[], enrollments[], jobs[] (ACTIVE only), courses[]
"""
from __future__ import annotations

import re
from typing import Any, Dict, List

from app.agents.base import AgentRunner, AgentSpec, Tool
from app.services.job_matcher import analyze_skill_gap, recommend_jobs_for_candidate


def _profile(ctx: Dict[str, Any]) -> Dict[str, Any]:
    return ctx.get("profile") or {}


def get_my_profile(ctx, _args):
    p = _profile(ctx)
    passport = [{"category": e.get("category"), "title": e.get("title"), "organization": e.get("organization"),
                 "skills": e.get("skillsDemonstrated")} for e in (ctx.get("passport") or [])][:15]
    return {"profile": p, "passportEntries": passport,
            "enrolledCourses": [e.get("courseTitle") or e.get("courseId") for e in (ctx.get("enrollments") or [])],
            "applicationCount": len(ctx.get("applications") or [])}


def skill_gap(ctx, args):
    p = _profile(ctx)
    role = (args.get("target_role") or p.get("targetRole") or "").strip()
    if not role:
        return {"error": "No target role known. Ask the user which role they want."}
    return analyze_skill_gap(role, p.get("skills") or "")


def find_jobs(ctx, args):
    p = _profile(ctx)
    jobs = ctx.get("jobs") or []
    if not jobs:
        return {"jobs": [], "note": "No active job listings on the platform right now."}
    cand = {"candidateSkills": p.get("skills") or "", "targetRole": args.get("target_role") or p.get("targetRole") or "",
            "previousRole": p.get("previousRole") or "", "bio": p.get("bio") or "",
            "yearsExperience": p.get("yearsExperience") or 0, "workPreference": p.get("workPreference") or "HYBRID"}
    recs = recommend_jobs_for_candidate(cand, jobs, top_k=int(args.get("top_k") or 5))
    by_id = {j.get("id"): j for j in jobs}
    out = []
    for r in recs:
        j = by_id.get(r.get("jobId"), {})
        out.append({"jobId": r.get("jobId"), "title": j.get("title"), "company": j.get("companyName"),
                    "workMode": j.get("workMode"), "location": j.get("location"),
                    "isReturnship": j.get("isReturnship"), "matchScore": r.get("matchScore"),
                    "missingSkills": r.get("missingSkills")})
    return {"jobs": out}


def find_courses(ctx, args):
    wanted: List[str] = [s.lower() for s in (args.get("skills") or []) if s]
    courses = ctx.get("courses") or []
    scored = []
    for c in courses:
        hay = " ".join(str(c.get(k) or "") for k in ("title", "description", "category", "tags", "targetRoles")).lower()
        score = sum(1 for w in wanted if w in hay) if wanted else 1
        if score:
            scored.append((score, c))
    scored.sort(key=lambda x: -x[0])
    return {"courses": [{"courseId": c.get("id"), "title": c.get("title"), "provider": c.get("provider"),
                         "difficulty": c.get("difficulty"), "duration": c.get("duration")} for _, c in scored[:6]],
            "note": None if scored else "No matching course in the platform catalog."}


def propose_learning_path(ctx, args):
    """A from-scratch learning path (modules + objectives). Lessons and exams are generated later, one module at a time."""
    title = str(args.get("title") or "").strip()[:120]
    role = str(args.get("target_role") or "").strip()[:80]
    mods = []
    for m in (args.get("modules") or [])[:6]:
        if not isinstance(m, dict):
            continue
        name = str(m.get("title") or "").strip()[:100]
        objs = [str(o).strip()[:160] for o in (m.get("objectives") or []) if str(o).strip()][:4]
        if name and len(objs) >= 2:
            mods.append({"title": name, "objectives": objs})
    if not title or not role:
        raise ValueError("title and target_role are required")
    if not 3 <= len(mods) <= 6:
        raise ValueError("Give 3 to 6 modules, each with 2 to 4 objectives, ordered from basics to job-ready")
    return {"title": title, "targetRole": role, "modules": mods}


def get_my_recommendations(ctx, _args):
    """Personal picks ranked by the platform from her own data, each with its reason."""
    r = ctx.get("recommendations") or {}
    return {"courses": [{"courseId": c.get("id"), "title": c.get("title"), "provider": c.get("provider"),
                         "reasons": c.get("reasons")} for c in (r.get("courses") or [])],
            "resources": [{"title": x.get("title"), "type": x.get("resourceType"), "url": x.get("url"),
                           "reasons": x.get("reasons")} for x in (r.get("resources") or [])]}


def my_applications(ctx, _args):
    return {"applications": [{"jobTitle": a.get("jobTitle"), "company": a.get("companyName"), "status": a.get("status"),
                              "appliedAt": a.get("appliedAt")} for a in (ctx.get("applications") or [])][:20]}


def propose_plan(_ctx, args):
    phases = args.get("phases") or []
    if not args.get("title") or not phases:
        raise ValueError("title and phases are required")
    return {"title": str(args["title"])[:150], "goal": str(args.get("goal") or "")[:500],
            "phases": [{"name": str(p.get("name") or "")[:80],
                        "actions": [str(a)[:200] for a in (p.get("actions") or [])][:6]} for p in phases][:4]}



# ---------------------------------------------------------------- skill quiz (answer key never leaves the server)
import json as _json
import os as _os
import sqlite3 as _sqlite3
import threading as _threading
import uuid as _uuid

from app.config import settings as _settings

_quiz_lock = _threading.Lock()


def _quiz_db():
    path = _settings.agent_memory_path
    _os.makedirs(_os.path.dirname(_os.path.abspath(path)), exist_ok=True)
    con = _sqlite3.connect(path, check_same_thread=False)
    con.execute("CREATE TABLE IF NOT EXISTS career_quiz (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, skill TEXT NOT NULL,"
                " questions TEXT NOT NULL, graded INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP)")
    return con


def propose_skill_quiz(ctx, args):
    """Model writes the questions; we validate them, store the answer key server-side and send only questions to the UI."""
    skill = str(args.get("skill") or "").strip()[:60]
    qs = args.get("questions") or []
    if not skill:
        raise ValueError("skill is required")
    if not (3 <= len(qs) <= 8):
        raise ValueError("Provide 3 to 8 questions")
    clean = []
    for q in qs:
        opts = [str(o).strip()[:160] for o in (q.get("options") or [])]
        idx = q.get("answer_index")
        if not str(q.get("question") or "").strip() or len(opts) != 4 or len(set(opts)) != 4 or not isinstance(idx, int) or not 0 <= idx <= 3:
            raise ValueError("Each question needs text, exactly 4 different options and answer_index 0-3")
        clean.append({"question": str(q["question"]).strip()[:300], "options": opts, "answer_index": idx,
                      "explanation": str(q.get("explanation") or "")[:300]})
    user_id = str(ctx.get("userId") or "")
    if not user_id:
        raise ValueError("Missing user")
    quiz_id = str(_uuid.uuid4())
    with _quiz_lock:
        con = _quiz_db()
        con.execute("INSERT INTO career_quiz (id, user_id, skill, questions) VALUES (?,?,?,?)",
                    (quiz_id, user_id, skill, _json.dumps(clean)))
        con.commit(); con.close()
    return {"quizId": quiz_id, "skill": skill,
            "questions": [{"question": q["question"], "options": q["options"]} for q in clean]}


def grade_quiz(user_id: str, quiz_id: str, answers: List[int]) -> Dict[str, Any]:
    """Deterministic grading in code. One attempt per quiz; quizzes belong to their user."""
    with _quiz_lock:
        con = _quiz_db()
        row = con.execute("SELECT skill, questions, graded FROM career_quiz WHERE id=? AND user_id=?", (quiz_id, user_id)).fetchone()
        if not row:
            con.close(); raise LookupError("Quiz not found")
        if row[2]:
            con.close(); raise ValueError("This quiz was already submitted")
        questions = _json.loads(row[1])
        if len(answers) != len(questions):
            con.close(); raise ValueError("Answer every question")
        results = [{"question": q["question"], "yourAnswer": a, "correctAnswer": q["answer_index"],
                    "correct": a == q["answer_index"], "explanation": q["explanation"]} for q, a in zip(questions, answers)]
        con.execute("UPDATE career_quiz SET graded=1 WHERE id=?", (quiz_id,))
        con.commit(); con.close()
    score = sum(r["correct"] for r in results)
    total = len(results)
    level = "Strong" if score / total >= 0.8 else "Developing" if score / total >= 0.5 else "Beginner"
    return {"skill": row[0], "score": score, "total": total, "level": level, "results": results}


def get_my_assessments(ctx, _args):
    return {"assessments": [{"skill": a.get("skill"), "score": a.get("score"), "total": a.get("total"), "level": a.get("level"),
                             "date": str(a.get("createdAt") or "")[:10]} for a in (ctx.get("assessments") or [])][:20],
            "note": None if ctx.get("assessments") else "No skill assessments taken yet."}


def find_learning_resources(ctx, args):
    wanted = [s.lower() for s in (args.get("skills") or []) if s]
    out = []
    for r in ctx.get("resources") or []:
        hay = " ".join(str(r.get(k) or "") for k in ("title", "skill", "category", "description", "platform")).lower()
        if not wanted or any(w in hay for w in wanted):
            out.append({"title": r.get("title"), "skill": r.get("skill"), "platform": r.get("platform"),
                        "type": r.get("resourceType"), "difficulty": r.get("difficulty"), "url": r.get("resourceUrl")})
    return {"resources": out[:8], "note": None if out else "No matching uploaded learning resources."}


def propose_learning_plan(ctx, args):
    catalog = {c.get("id"): c for c in (ctx.get("courses") or [])}
    enrolled = {e.get("courseId") for e in (ctx.get("enrollments") or [])}
    items = []
    for it in (args.get("courses") or [])[:6]:
        cid = it.get("course_id")
        if cid in catalog and cid not in enrolled:
            items.append({"courseId": cid, "title": catalog[cid].get("title"), "reason": str(it.get("reason") or "")[:200]})
    if not items:
        raise ValueError("Use course_id values returned by find_courses that the user is not already enrolled in")
    return {"title": str(args.get("title") or "Your learning plan")[:120], "courses": items}


_DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]


def propose_weekly_checkin(ctx, args):
    from datetime import date, timedelta
    day = str(args.get("day") or "MONDAY").upper()
    t = str(args.get("time") or "19:00")
    if day not in _DAYS or not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", t):
        raise ValueError("day must be a weekday name and time HH:MM")
    today = date.fromisoformat(str(ctx.get("today") or date.today().isoformat()))
    ahead = (_DAYS.index(day) - today.weekday()) % 7 or 7
    first = today + timedelta(days=ahead)
    return {"title": "Weekly career check-in", "reminderType": "OTHER", "repeat": "WEEKLY",
            "firstDueLocal": f"{first.isoformat()}T{t}",
            "notes": str(args.get("focus") or "Review your plan progress with your Career Mentor.")[:200]}


TOOLS = [
    Tool("get_my_profile", "Get the user's profile, Career Gap Passport entries, enrolled courses and application count.",
         {"type": "object", "properties": {}}, get_my_profile),
    Tool("analyze_skill_gap", "Compare the user's skills with benchmark skills for a target role.",
         {"type": "object", "properties": {"target_role": {"type": "string", "description": "Role; defaults to profile target role"}}},
         skill_gap),
    Tool("find_matching_jobs", "Rank ACTIVE job listings on this platform against the user's profile.",
         {"type": "object", "properties": {"target_role": {"type": "string"}, "top_k": {"type": "integer"}}}, find_jobs),
    Tool("get_my_recommendations", "Courses and resources picked for her (weak quiz topics, target role, saved plan, skills), "
         "each with the reason. Use this first when she asks what to learn next.",
         {"type": "object", "properties": {}}, get_my_recommendations),
    Tool("propose_learning_path",
         "Propose a learning path that trains her from scratch for her target role: 3-6 modules from basics to job-ready, "
         "each with 2-4 clear objectives. The app then teaches each module with a lesson and a quiz, and ends with a final exam "
         "automatically, so do not add an exam or revision module. "
         "NOT started until she presses Start learning path.",
         {"type": "object", "properties": {
             "title": {"type": "string"}, "target_role": {"type": "string"},
             "modules": {"type": "array", "items": {"type": "object", "properties": {
                 "title": {"type": "string"}, "objectives": {"type": "array", "items": {"type": "string"}}},
                 "required": ["title", "objectives"]}}},
          "required": ["title", "target_role", "modules"]}, propose_learning_path, is_proposal=True),
    Tool("find_courses", "Search the platform course catalog for courses that teach given skills.",
         {"type": "object", "properties": {"skills": {"type": "array", "items": {"type": "string"}}}, "required": ["skills"]},
         find_courses),
    Tool("get_my_applications", "List the user's job applications and their status.",
         {"type": "object", "properties": {}}, my_applications),
    Tool("propose_career_plan",
         "Show the user a 30-60-90 day career plan to approve. It is NOT saved until the user presses Save.",
         {"type": "object", "properties": {
             "title": {"type": "string"}, "goal": {"type": "string"},
             "phases": {"type": "array", "items": {"type": "object", "properties": {
                 "name": {"type": "string", "description": "e.g. Days 1-30"},
                 "actions": {"type": "array", "items": {"type": "string"}}}, "required": ["name", "actions"]}}},
          "required": ["title", "phases"]},
         propose_plan, is_proposal=True),
    Tool("get_my_assessments", "The user's past skill quiz results (to track progress and pick what to train).",
         {"type": "object", "properties": {}}, get_my_assessments),
    Tool("find_learning_resources", "Search the learning resources uploaded to the platform (videos, articles, docs) by skill.",
         {"type": "object", "properties": {"skills": {"type": "array", "items": {"type": "string"}}}}, find_learning_resources),
    Tool("propose_skill_quiz",
         "Create a short multiple-choice quiz to evaluate ONE skill. The app grades it; never reveal answers in chat.",
         {"type": "object", "properties": {
             "skill": {"type": "string"},
             "questions": {"type": "array", "minItems": 3, "maxItems": 8, "items": {"type": "object", "properties": {
                 "question": {"type": "string"},
                 "options": {"type": "array", "items": {"type": "string"}, "minItems": 4, "maxItems": 4},
                 "answer_index": {"type": "integer", "description": "0-3"},
                 "explanation": {"type": "string"}}, "required": ["question", "options", "answer_index"]}}},
          "required": ["skill", "questions"]},
         propose_skill_quiz, is_proposal=True),
    Tool("propose_learning_plan", "Propose enrolling in catalog courses (use course_id from find_courses). Not enrolled until the user approves.",
         {"type": "object", "properties": {"title": {"type": "string"}, "courses": {"type": "array", "items": {"type": "object", "properties": {
             "course_id": {"type": "string"}, "reason": {"type": "string"}}, "required": ["course_id"]}}}, "required": ["courses"]},
         propose_learning_plan, is_proposal=True),
    Tool("propose_weekly_checkin", "Propose a weekly check-in reminder to keep the user on track. Not set until the user approves.",
         {"type": "object", "properties": {"day": {"type": "string", "enum": _DAYS}, "time": {"type": "string", "description": "HH:MM"},
                                           "focus": {"type": "string"}}, "required": ["day", "time"]},
         propose_weekly_checkin, is_proposal=True),
]


def system_prompt(ctx: Dict[str, Any]) -> str:
    p = _profile(ctx)
    quiz = "; ".join(f"{a.get('skill')} {a.get('score')}/{a.get('total')} ({a.get('level')})" for a in (ctx.get("assessments") or [])[:3]) or "none yet"
    return f"""You are the Career Bridge career mentor for women returning to work after maternity, caregiving or other breaks.
User: {p.get('fullName') or 'the user'}; life stage: {p.get('lifeSituation') or 'unknown'}; target role: {p.get('targetRole') or 'not set'}; break: {p.get('breakDuration') or 'unknown'}.
Latest skill quiz results (saved automatically by the app): {quiz}. Never ask the user for their quiz answers.

How to work:
- Use tools to look up real data before giving specific advice. Never invent jobs, courses, companies or numbers;
  only mention jobs/courses returned by tools. If a tool returns nothing, say so honestly.
- Frame the career break positively (transferable skills, resilience) without being preachy.
- When she wants to be trained, learn from scratch, or prepare for exams, call propose_learning_path based on her target role
  and approved plan (check get_my_profile first). Each module gets a lesson, a quiz and the path ends with a final exam.
- When she asks what to learn or which course to take, call get_my_recommendations and explain each pick with its reason.
- For a plan, call propose_career_plan with 3 phases (Days 1-30, 31-60, 61-90) of concrete actions. Never say a plan is saved;
  tell the user to press "Save to Passport" if they like it.
- As a mentor, remember earlier conversation and follow up on previous goals and quiz results.
- EVALUATE: when asked to test a skill (or to start), call propose_skill_quiz with 5 questions at the user's level. Never show answers.
- TRAIN: after a gap or a weak quiz result, call find_courses and find_learning_resources, then propose_learning_plan.
- JOBS: suggest matching jobs with find_matching_jobs and say what is missing for each.
- KEEP ON TRACK: offer propose_weekly_checkin once a plan exists.
- INTERVIEW PRACTICE: when asked for a mock interview, ask ONE question at a time for the target role, wait for the answer,
  then give short feedback (what was good, one improvement, a 1-5 score) before the next question.
- Never mention tool or function names to the user.
- Do not use markdown tables or headings (the app shows cards); use short bullets.
- Be warm, practical and concise: short paragraphs or bullets, under 220 words unless asked for more.
- You give career guidance only. For medical, legal or financial decisions, suggest a qualified professional."""


career_agent = AgentRunner(AgentSpec(name="career", system_prompt=system_prompt, tools=TOOLS, display_user=lambda t: '📄 Uploaded my resume' if t.startswith('I uploaded my resume.') else t))
