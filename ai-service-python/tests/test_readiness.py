"""Readiness assessor: paper validation and rubric scoring (model calls faked; synthetic data)."""
import pytest

from app.agents import readiness, training

SKILLS = [{"name": n, "objectives": ["a", "b"]} for n in ("Test design", "Bug reports", "SQL basics", "Agile teamwork")]
RUBRIC = [{"criterion": "Reproduces the bug", "keywords": ["reproduce", "steps"]},
          {"criterion": "Sets severity", "keywords": ["severity", "impact"]}]
ANSWER = "First I would reproduce the bug and write clear steps, then I set the severity based on user impact and tell the team."


def _paper(prompt):
    if "multiple-choice" in prompt:
        return {"skills": SKILLS, "questions": [
            {"skill": SKILLS[i % 4]["name"].upper(), "question": f"Q{i}", "options": ["a", "b", "c", "d"], "answer_index": 2} for i in range(9)]
            + [{"skill": "Cooking", "question": "off list", "options": ["a", "b", "c", "d"], "answer_index": 0}]}
    return {"questions": [{"skill": "Bug reports", "question": "What do you do?", "modelAnswer": "m", "rubric": RUBRIC}]}


def test_paper_is_validated_and_key_follows_shuffle(monkeypatch):
    monkeypatch.setattr(readiness.rx, "ask_model", _paper)
    p = readiness.generate("QA Tester", "Beginner", "")
    singles = [q for q in p["questions"] if q["type"] == "single"]
    assert len(singles) == 8 and all(q["options"][q["answerIndex"]] == "c" for q in singles)
    assert {q["skill"] for q in singles} == {s["name"] for s in SKILLS}
    assert [q["marks"] for q in p["questions"] if q["type"] == "written"] == [4]
    monkeypatch.setattr(readiness.rx, "ask_model", lambda _: {"skills": SKILLS[:1], "questions": []})
    with pytest.raises(training.TrainingContentError):
        readiness.generate("QA Tester", "Beginner", "")


def test_coding_questions_only_when_the_role_needs_them(monkeypatch):
    task = {"skill": "SQL basics", "question": "Add two numbers", "starterCode": "def add(a, b):", "examples": [{"input": "1, 2", "output": "3"}],
            "modelAnswer": "def add(a, b):\n    return a + b", "rubric": [{"criterion": "Returns the sum", "keywords": ["return"]}]}

    def ask(prompt):
        if "coding tasks" in prompt:
            return {"questions": [task, {**task, "question": "Second"}, {**task, "examples": []}]}
        return {**_paper(prompt), "codingLanguage": "python"}
    monkeypatch.setattr(readiness.rx, "ask_model", ask)
    qs = readiness.generate("Python Developer", "Beginner", "")["questions"]
    assert [q["type"] for q in qs][8:] == ["written", "code", "code"]
    assert qs[-1]["language"] == "Python" and qs[-1]["rubric"][0]["criterion"] == readiness.CORRECT
    monkeypatch.setattr(readiness.rx, "ask_model", lambda p: {**_paper(p), "codingLanguage": ""})
    assert all(q["type"] != "code" for q in readiness.generate("HR Manager", "Beginner", "")["questions"])


def test_code_is_reviewed_and_unchanged_starter_scores_zero(monkeypatch):
    rubric = [{"criterion": readiness.CORRECT, "keywords": ["return"]}, {"criterion": "Returns the sum", "keywords": ["return"]}]
    args = ("Dev", "Add two numbers", "m", rubric)
    monkeypatch.setattr(readiness.rx, "ask_model", lambda _: pytest.fail("model must not be called"))
    assert readiness.grade(*args, "def add(a, b):", 5, "Python", "def add(a, b):")["marks"] == 0
    prompts = []
    monkeypatch.setattr(readiness.rx, "ask_model", lambda p: prompts.append(p) or {"points": [
        {"id": i, "level": "met", "evidence": "return a + b"} for i in range(2)], "feedback": "ok"})
    r = readiness.grade(*args, "def add(a, b):\n    return a + b", 5, "Python", "def add(a, b):", [{"input": "1, 2", "output": "3"}])
    assert r["marks"] == 5 and r["flags"] == [] and "Trace it by hand" in prompts[0]


def _grade(answer=ANSWER):
    return readiness.grade("QA", "A user reports a crash. What do you do?", "m", RUBRIC, answer)


def test_marks_come_from_code_and_need_real_evidence(monkeypatch):
    points = [{"id": 0, "level": "met", "evidence": "reproduce the bug"}, {"id": 1, "level": "met", "evidence": "words not in the answer"}]
    monkeypatch.setattr(readiness.rx, "ask_model", lambda _: {"points": points, "feedback": "ok", "marks": 999})
    r = _grade()
    assert r["gradedBy"] == "agent" and [p["level"] for p in r["points"]] == ["met", "partial"] and r["marks"] == 3.0


def test_keyword_check_when_agent_fails(monkeypatch):
    def boom(_):
        raise RuntimeError("down")
    monkeypatch.setattr(readiness.rx, "ask_model", boom)
    assert _grade()["marks"] == 4.0 and _grade()["gradedBy"] == "keywords"
    short = _grade("reproduce steps severity impact")
    assert "TOO_SHORT" in short["flags"] and short["marks"] == 2.0


def test_blank_and_copied_answers_score_zero_without_a_model_call(monkeypatch):
    monkeypatch.setattr(readiness.rx, "ask_model", lambda _: pytest.fail("model must not be called"))
    assert _grade("  ")["flags"] == ["BLANK"]
    copied = _grade("A user reports a crash. What do you do?")
    assert copied["flags"] == ["COPIED_QUESTION"] and copied["marks"] == 0
