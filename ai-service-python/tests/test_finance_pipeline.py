"""Standalone finance_agent.py (not connected to the app). Model calls are faked."""
import pytest

import app.agents.report_extract as rx
from app.agents import finance_agent as fa

DATA = {"today": "2026-12-02", "budget": {"income": 60000, "expenses": {"housing": 15000, "food": 8000, "transport": 3000}},
        "goals": [{"title": "Delivery fund", "target": 50000, "saved": 10000, "targetDate": "2027-04-30"},
                  {"title": "Emergency", "target": 30000}],
        "returnToWork": {"monthlySalary": 70000, "taxPercent": 10, "childcareMonthly": 12000, "commuteMonthly": 3000}}


def test_numbers_are_computed_in_code():
    n = fa.calculate(fa.validate({"data": DATA}))["numbers"]
    assert n["budget"]["monthlySurplus"] == 34000 and n["budget"]["savingsRatePercent"] == 57
    assert n["goals"][0] == {"title": "Delivery fund", "remaining": 40000, "monthsLeft": 4, "perMonthNeeded": 10000, "onTrack": True}
    assert n["goals"][1]["perMonthNeeded"] is None
    assert n["returnToWork"] == {"monthlyNetGain": 48000, "paysOff": True}


def test_missing_values_are_never_assumed():
    n = fa.calculate(fa.validate({"data": {"goals": [{"title": "X", "target": 100}], "returnToWork": {"monthlySalary": 1}}}))["numbers"]
    assert "monthly income" in n["missing"] and "returnToWork" not in n
    with pytest.raises(fa.FinanceInputError):
        fa.validate({"data": {}})
    with pytest.raises(fa.FinanceInputError):
        fa.validate({"data": {"budget": {"income": -5}}})


def test_model_cannot_add_numbers(monkeypatch):
    monkeypatch.setattr(rx, "ask_model", lambda *a: {"summary": "You keep 34000 a month. You could earn 99999 more.",
                                                    "tips": ["Housing is 15000.", "Invest 5000 in stocks."]})
    r = fa.analyze_finances(DATA)
    assert "99999" not in r["reply"] and "5000 in stocks" not in r["reply"]
    assert "34000" in r["reply"] and "not financial" in r["reply"]
