"""Single-file agent pipelines (career_agent, health_agent). NVIDIA calls are faked; synthetic data only."""
from datetime import date

import pytest

import app.agents.report_extract as rx
from app.agents import career_agent as ca
from app.agents import health_agent as ha

T = date(2026, 12, 2)


def test_gaps_merge_overlaps_and_ignore_unclear_dates():
    jobs = [{"company": "A", "start": "2015-01", "end": "2018-06"},
            {"company": "B", "start": "2017-09", "end": "2019-12"},     # overlaps A: no gap
            {"company": "C", "start": "2020-06", "end": "2022-03"},     # 5-month gap after B
            {"company": "D", "start": "2019", "end": None}]             # unclear
    g = ca.compute_gaps(jobs, T)
    assert g["pastGaps"] == [{"after": "B", "before": "C", "months": 5}]
    assert g["currentBreak"] == {"months": 56, "approximate": False}
    assert g["unclearDates"] == ["D"]


def test_year_only_dates_never_create_a_gap_and_present_is_today():
    g = ca.compute_gaps([{"company": "A", "start": "2012", "end": "2015"}, {"company": "B", "start": "2016", "end": "Present"}], T)
    assert g["pastGaps"] == [] and g["currentBreak"] is None


def test_unsafe_sentences_are_removed():
    s = ha.safe_sentences("Haemoglobin carries oxygen. This indicates an anaemia. You may have a thyroid disorder. Take 2 tablets. "
                          "Both are low, which may indicate low iron stores. This could mean stress.")
    assert s == "Haemoglobin carries oxygen."


@pytest.fixture
def fake(monkeypatch):
    calls = []
    def nvidia(content):
        text = content if isinstance(content, str) else content[0]["text"]
        calls.append(text[:40])
        if text.startswith("Extract this resume"):
            return {"isResume": True, "name": "Test Person", "skills": ["Excel", "SQL"],
                    "employment": [{"company": "Acme", "role": "Analyst", "start": "2016-04", "end": "2021-03"}],
                    "education": [{"degree": "BCom"}]}
        if text.startswith("You are a career comeback"):
            return {"summary": "Strong analyst.", "strengths": ["5 years at Acme"], "roles": ["Data Analyst"],
                    "skillsToUpdate": [{"skill": "Power BI", "why": "Common in analyst jobs", "priority": "Urgent"}],
                    "roadmap": [{"phase": "Days 1-30", "actions": ["Refresh SQL"]}], "gapAnswer": "I cared for my child."}
        if text.startswith("You explain lab results"):
            return {"overview": "Two results are low.", "questionsForDoctor": ["Should I repeat the test?", "Is this anaemia?"],
                    "explanations": [{"test": "Haemoglobin", "meaning": "It carries oxygen. This means you have anaemia."},
                                     {"test": "Glucose", "meaning": "Blood sugar."}],
                    "reminders": [{"title": "Iron tablet", "type": "MEDICINE", "after_days": 0, "time": "14:00", "repeat": "NONE", "notes": "one daily"},
                                  {"title": "Bad", "type": "PILL", "time": "99:00"}]}
        return {"isMedicalReport": True, "reportType": "CBC", "advice": "Iron tablet one daily.",
                "tests": [{"name": "Haemoglobin", "value": "8.5", "unit": "g/dL", "reference": "11.5 - 15.5"},
                          {"name": "Ferritin", "value": "10", "unit": "ng/mL", "reference": "15 - 150"},
                          {"name": "Glucose", "value": "90", "unit": "mg/dL", "reference": "70 - 100"}]}
    monkeypatch.setattr(rx, "ask_model", nvidia)
    return calls


def test_career_pipeline_from_text_resume(fake):
    text = b"Test Person, Analyst at Acme 2016-2021. Skills: Excel, SQL. BCom. " * 3
    r = ca.analyze_resume("u-career", text, "text/plain")
    assert r["profile"]["employment"][0]["company"] == "Acme"
    assert r["gaps"]["currentBreak"]["months"] > 60
    assert r["advice"]["skillsToUpdate"][0]["priority"] == "Medium"      # invalid value normalised in code
    assert "Power BI" in r["reply"] and "Save roadmap" in r["reply"]
    assert fake[0].startswith("Extract this resume") and fake[1].startswith("You are a career")


def test_career_pipeline_stops_on_bad_input(fake, monkeypatch):
    with pytest.raises(rx.ExtractionError):
        ca.analyze_resume("u", b"", "text/plain")
    with pytest.raises(rx.ExtractionError):
        ca.analyze_resume("u", b"hello", "application/zip")
    monkeypatch.setattr(rx, "ask_model", lambda *a: {"isResume": False})
    with pytest.raises(rx.ExtractionError):
        ca.analyze_resume("u", b"x" * 100, "text/plain")


def test_health_pipeline_is_safe_and_complete(fake):
    from tests.test_report_agent import _photo_bytes
    r = ha.analyze_report("u-health", _photo_bytes((900, 700)), "image/png", "2026-12-02")
    assert [t["status"] for t in r["report"]["tests"]] == ["LOW", "LOW", "NORMAL"]
    reply = r["reply"].lower()
    assert "anaemia" not in reply and "contact your doctor soon" in reply      # Ferritin 10 < 0.67*15 -> urgent
    assert "ferritin" in reply                                                  # flagged test added even though model skipped it
    assert "glucose" not in reply.split("results outside the range")[1].split("advice")[0]  # normal test not listed as flagged
    assert [p["reminderType"] for p in r["proposals"]] == ["MEDICINE"]        # read from the report's advice, not the model
    assert r["proposals"][0]["repeat"] == "DAILY" and r["proposals"][0]["firstDueLocal"] == "2026-12-02T08:00"
    assert "not a diagnosis" in reply


def test_reminders_come_from_the_advice_text():
    r = ha.reminders_from_advice("Iron tablet one daily after lunch. Repeat Haemoglobin after 4 weeks. Review visit in 2 months.")
    assert [(x["type"], x["after_days"], x["time"]) for x in r] == [("MEDICINE", 0, "14:00"), ("TEST", 28, "09:00"), ("APPOINTMENT", 60, "09:00")]
    assert ha.reminders_from_advice("Eat well and rest.") == []


def test_resume_is_parsed_locally_without_model(fake):
    text = b"""Priya Test
Experience
Data Analyst at Acme Corp   Apr 2016 - Mar 2021
Built monthly reports.
Software Engineer | Beta Labs | 06/2013 - 2016
Education
B.Com, Test University 2012
Skills
Excel, SQL, Power BI
"""
    r = ca.analyze_resume("u-local", text, "text/plain")
    assert r["extractedBy"] == "local" and not any(c.startswith("Extract this resume") for c in fake)
    assert r["profile"]["employment"][0] == {"company": "Acme Corp", "role": "Data Analyst", "start": "2016-04", "end": "2021-03"}
    assert r["profile"]["employment"][1]["company"] == "Beta Labs" and "SQL" in r["profile"]["skills"]
