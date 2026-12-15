import json
from types import SimpleNamespace
from fastapi.testclient import TestClient

from app.main import app
from app.services import groq_coach

client = TestClient(app)


def _fake_groq_json_factory(payload_dict):
    def _factory(_timeout):
        class _Completions:
            @staticmethod
            def create(**_kwargs):
                return SimpleNamespace(
                    choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload_dict)))]
                )
        return SimpleNamespace(chat=SimpleNamespace(completions=_Completions()))
    return _factory


def test_dynamic_skill_gap_non_technical_role_pydantic_validation():
    fake_payload = {
        "roleCategory": "Human Resources",
        "benchmarkSkills": ["Talent Acquisition", "HR Operations", "Compliance", "Stakeholder Management"],
        "matchedSkills": ["Talent Acquisition"],
        "missingSkills": ["HR Operations", "Compliance"],
        "matchScore": 52,
        "confidenceVerdict": "Strong recruiting core; strengthen HR compliance.",
        "assessmentQuestions": [
            {"id": "q1", "question": "Have you managed payroll compliance?", "skill": "Compliance"}
        ],
        "recommendations": [
            {
                "skill": "HR Operations",
                "priority": "High",
                "reason": "Core HR Manager accountability",
                "courseSuggestion": "Modern HR Operations Lab",
                "estimatedWeeks": 2,
                "roadmapSteps": ["Week 1: SOPs", "Week 2: HRIS Audit"],
            }
        ],
    }
    res = groq_coach.generate_dynamic_skill_gap_sync(
        {"targetRole": "HR Manager", "currentSkills": "Talent Acquisition"},
        timeout_seconds=10.0,
        groq_client_factory=_fake_groq_json_factory(fake_payload),
    )
    assert res["targetRole"] == "HR Manager"
    assert res["matchScore"] == 52
    assert res["recommendations"][0]["roadmapSteps"] == ["Week 1: SOPs", "Week 2: HRIS Audit"]


def test_adaptive_interview_turn_and_weighted_evaluation():
    turn_payload = {
        "question": "Can you share concrete metrics from that HR rollout?",
        "questionType": "FOLLOW_UP",
        "focusArea": "Impact Depth",
        "rationale": "Probing previous concise answer.",
        "coachingTip": "Quantify timeline and outcomes.",
    }
    turn = groq_coach.generate_adaptive_interview_turn_sync(
        {"targetRole": "HR Manager", "questionNumber": 2, "maxQuestions": 5, "history": [{"question": "Q1", "answer": "Did onboarding."}]},
        timeout_seconds=10.0,
        groq_client_factory=_fake_groq_json_factory(turn_payload),
    )
    assert turn["questionType"] == "FOLLOW_UP"
    assert turn["questionNumber"] == 2

    eval_payload = {
        "overallScore": 99,
        "weightedBreakdown": {"roleKnowledge": 80, "communication": 84, "problemSolving": 76, "gapConfidence": 80},
        "strengths": ["Clear communication"],
        "improvements": ["Add quantitative retention metrics"],
        "recommendationSummary": "Strong returner candidate.",
        "detailedFeedback": [
            {"questionNumber": 1, "question": "Q1", "score": 80, "strengths": ["Clear"], "improvements": ["Metrics"], "feedback": "Good"}
        ],
    }
    evaluated = groq_coach.evaluate_interview_transcript_sync(
        {"targetRole": "HR Manager", "transcript": [{"question": "Q1", "answer": "Led onboarding"}]},
        timeout_seconds=10.0,
        groq_client_factory=_fake_groq_json_factory(eval_payload),
    )
    # Deterministic weighted composite: 80*0.35 + 76*0.25 + 84*0.25 + 80*0.15 = 28 + 19 + 21 + 12 = 80
    assert evaluated["overallScore"] == 80


def test_router_requires_valid_internal_key_when_configured(monkeypatch):
    monkeypatch.setenv("INTERNAL_SERVICE_KEY", "test-secret-key")
    monkeypatch.setenv("REQUIRE_INTERNAL_SERVICE_KEY", "true")
    resp = client.post("/internal/career-ai/skill-gap", json={"targetRole": "HR Manager"})
    assert resp.status_code == 401
