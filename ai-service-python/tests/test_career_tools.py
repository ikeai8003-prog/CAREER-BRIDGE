"""Career Mentor upgrade tools (offline). Memory/quiz DB goes to a temp file."""
import os, tempfile
os.environ["AGENT_MEMORY_PATH"] = os.path.join(tempfile.mkdtemp(), "mem.sqlite")

import pytest
from app.config import settings
from app.agents import career as c

Q = [{"question": f"Q{i}?", "options": ["a", "b", "c", "d"], "answer_index": i % 4, "explanation": "because"} for i in range(5)]


@pytest.fixture(autouse=True)
def _tmp_db(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "agent_memory_path", str(tmp_path / "mem.sqlite"))


def test_quiz_hides_answers_and_grades_in_code():
    p = c.propose_skill_quiz({"userId": "u1"}, {"skill": "SQL", "questions": Q})
    assert all("answer_index" not in q and "explanation" not in q for q in p["questions"])
    r = c.grade_quiz("u1", p["quizId"], [0, 1, 2, 3, 3])   # last one wrong (answer 0)
    assert (r["score"], r["total"], r["level"]) == (4, 5, "Strong")
    assert r["results"][4]["correct"] is False
    with pytest.raises(ValueError):
        c.grade_quiz("u1", p["quizId"], [0, 1, 2, 3, 0])   # one attempt only
    p2 = c.propose_skill_quiz({"userId": "u1"}, {"skill": "SQL", "questions": Q})
    with pytest.raises(LookupError):
        c.grade_quiz("someone-else", p2["quizId"], [0] * 5)  # owner only


def test_quiz_validation():
    bad = [dict(Q[0], options=["a", "a", "b", "c"])] * 3
    with pytest.raises(ValueError):
        c.propose_skill_quiz({"userId": "u1"}, {"skill": "SQL", "questions": bad})
    with pytest.raises(ValueError):
        c.propose_skill_quiz({"userId": "u1"}, {"skill": "SQL", "questions": Q[:2]})


def test_learning_plan_uses_only_catalog_courses_not_already_enrolled():
    ctx = {"courses": [{"id": "c1", "title": "SQL Basics"}, {"id": "c2", "title": "Excel"}], "enrollments": [{"courseId": "c2"}]}
    p = c.propose_learning_plan(ctx, {"courses": [{"course_id": "c1", "reason": "gap"}, {"course_id": "c2"}, {"course_id": "fake"}]})
    assert [x["courseId"] for x in p["courses"]] == ["c1"]
    with pytest.raises(ValueError):
        c.propose_learning_plan(ctx, {"courses": [{"course_id": "fake"}]})


def test_weekly_checkin_next_occurrence():
    p = c.propose_weekly_checkin({"today": "2026-11-18"}, {"day": "MONDAY", "time": "19:00"})   # 18 Nov 2026 is a Wednesday
    assert p["firstDueLocal"] == "2026-11-23T19:00" and p["repeat"] == "WEEKLY"
    with pytest.raises(ValueError):
        c.propose_weekly_checkin({"today": "2026-11-18"}, {"day": "FUNDAY", "time": "19:00"})


def test_resources_search():
    ctx = {"resources": [{"title": "SQL joins video", "skill": "SQL", "platform": "YouTube"}, {"title": "Figma intro", "skill": "Design"}]}
    assert [r["title"] for r in c.find_learning_resources(ctx, {"skills": ["sql"]})["resources"]] == ["SQL joins video"]
