"""Deterministic health safety rules (synthetic text only)."""
from app.agents import health_safety as hs
from app.agents.base import AgentRunner, AgentSpec


def test_emergency_phrases_trigger_and_negation_does_not():
    assert hs.emergency_flags("I have severe chest pain and sweating")
    assert hs.emergency_flags("baby is moving less since morning")
    assert hs.emergency_flags("heavy bleeding after delivery")
    assert hs.emergency_flags("Worst headache of my life with blurred vision")
    assert not hs.emergency_flags("no chest pain, just a mild cough")
    assert not hs.emergency_flags("I want to book a check-up next week")


def test_precheck_returns_fixed_reply_with_112():
    r = hs.precheck("I can't breathe properly")
    assert r and r["urgency"] == "emergency" and "112" in r["reply"] and hs.DISCLAIMERS["symptoms"] in r["reply"]
    assert hs.precheck("remind me to drink water") is None


def test_symptom_urgency_is_decided_in_code():
    assert hs.assess_symptoms("mild cold and runny nose", 1, 3)["urgency"] == "self_care"
    assert hs.assess_symptoms("fever and body ache", 4, 5)["urgency"] == "prompt_clinic"       # 3+ days
    assert hs.assess_symptoms("cramps", 1, 4, pregnant=True)["urgency"] == "prompt_clinic"   # pregnancy + pain
    assert hs.assess_symptoms("sudden numbness and slurred speech")["urgency"] == "emergency"


def test_emergency_skips_the_model_entirely(monkeypatch):
    import app.agents.base as base
    def boom():
        raise AssertionError("model must not be called for an emergency")
    monkeypatch.setattr(base, "get_llm", boom)
    agent = AgentRunner(AgentSpec(name="safety-test", system_prompt=lambda c: "x", precheck=hs.precheck))
    out = agent.chat("u-safe", "I have chest pain spreading to my arm", {})
    assert out["urgency"] == "emergency" and out["toolsUsed"] == ["safety_check"] and "112" in out["reply"]
    events = list(agent.stream("u-safe", "she collapsed and is unconscious", {}))
    assert len(events) == 1 and events[0]["type"] == "final" and "112" in events[0]["reply"]


def test_medicine_schedule_only_from_a_stated_source():
    import pytest
    from app.agents.report import propose_medicine_schedule
    ctx = {"today": "2026-12-02"}
    p = propose_medicine_schedule(ctx, {"name": "Iron", "dose_text": "1 tablet", "times": ["14:00"], "source": "PRESCRIPTION", "for_days": 30})
    assert p["startDate"] == "2026-12-02" and p["endDate"] == "2026-12-31" and p["disclaimer"] == hs.DISCLAIMERS["medication"]
    with pytest.raises(ValueError):
        propose_medicine_schedule(ctx, {"name": "Iron", "times": ["14:00"], "source": "MY_IDEA"})
    with pytest.raises(ValueError):
        propose_medicine_schedule(ctx, {"name": "Iron", "times": ["2pm"], "source": "PRESCRIPTION"})
