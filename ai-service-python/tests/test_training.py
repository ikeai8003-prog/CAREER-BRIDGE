"""Training content validation (model calls faked; synthetic data)."""
import pytest

from app.agents import training
from app.agents.career import propose_learning_path


def test_learning_path_needs_ordered_modules_with_objectives():
    p = propose_learning_path({}, {"title": "QA from scratch", "target_role": "QA Tester", "modules": [
        {"title": "Basics", "objectives": ["What testing is", "Test levels"]},
        {"title": "Test cases", "objectives": ["Write one", "Edge cases"]},
        {"title": "Bugs", "objectives": ["Severity", "Reproduce"]}]})
    assert p["targetRole"] == "QA Tester" and len(p["modules"]) == 3
    with pytest.raises(ValueError):
        propose_learning_path({}, {"title": "x", "target_role": "y", "modules": [{"title": "only one", "objectives": ["a", "b"]}]})


def test_questions_are_validated_and_bad_ones_dropped(monkeypatch):
    good = [{"question": f"Q{i}", "options": ["a", "b", "c", "d"], "answer_index": 2, "explanation": "c"} for i in range(5)]
    bad = [{"question": "dup options", "options": ["a", "a", "b", "c"], "answer_index": 0},
           {"question": "bad index", "options": ["a", "b", "c", "d"], "answer_index": 7}]
    monkeypatch.setattr(training.rx, "ask_model", lambda prompt: {"questions": good + bad})
    out = training.questions("QA", "Basics", ["x"], 5)
    assert out["source"] == "ai_sample" and len(out["questions"]) == 5
    assert all(q["options"][q["answerIndex"]] == "c" and len(q["options"]) == 4 for q in out["questions"])   # key follows the shuffle
    monkeypatch.setattr(training.rx, "ask_model", lambda prompt: {"questions": bad})
    with pytest.raises(training.TrainingContentError):
        training.questions("QA", "Basics", ["x"], 5)
    with pytest.raises(training.TrainingContentError):
        training.questions("QA", "Basics", ["x"], 5, source="unknown_bank")


def test_lesson_needs_real_sections(monkeypatch):
    monkeypatch.setattr(training.rx, "ask_model", lambda prompt: {"title": "T", "sections": [{"heading": "A", "body": "text"},
                                                                                            {"heading": "B", "body": "more"}],
                                                                   "keyTerms": [{"term": "bug", "meaning": "a defect"}], "_provider": "nvidia"})
    l = training.lesson("QA", "Basics", ["x"], "tester")
    assert len(l["sections"]) == 2 and l["keyTerms"][0]["term"] == "bug"
    monkeypatch.setattr(training.rx, "ask_model", lambda prompt: {"title": "T", "sections": []})
    with pytest.raises(training.TrainingContentError):
        training.lesson("QA", "Basics", ["x"], "")
