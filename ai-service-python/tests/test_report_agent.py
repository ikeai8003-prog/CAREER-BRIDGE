"""Report extraction/flagging and report agent tool tests. Synthetic test data only; NVIDIA calls are faked."""
import io
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

import app.agents.report_extract as rx
from app.agents.report import propose_reminder, get_my_saved_reports
from app.main import app

RAW = {"isMedicalReport": True, "reportType": "CBC", "reportDate": "2026-11-10", "labName": "Test Lab",
       "tests": [{"name": "Haemoglobin", "value": "9.8", "unit": "g/dL", "reference": "11.5 - 15.5"},
                 {"name": "TSH", "value": "9.2", "unit": "mIU/L", "reference": "0.4-4.0"},
                 {"name": "Glucose", "value": "88", "unit": "mg/dL", "reference": "70 - 100"},
                 {"name": "LDL", "value": "120", "unit": "mg/dL", "reference": "< 130"},
                 {"name": "Note", "value": "Positive", "unit": None, "reference": "Negative"}],
       "advice": "Repeat CBC after 4 weeks."}


def test_reference_parsing():
    assert rx.parse_reference("11.5 - 15.5") == (11.5, 15.5)
    assert rx.parse_reference("0,4 – 4,0") == (0.4, 4.0)
    assert rx.parse_reference("< 130") == (None, 130)
    assert rx.parse_reference("up to 200") == (None, 200)
    assert rx.parse_reference(">= 30") == (30, None)
    assert rx.parse_reference("Negative") == (None, None)


def test_flags_are_deterministic():
    r = rx.flag_report(RAW)
    st = {t["name"]: t["status"] for t in r["tests"]}
    assert st == {"Haemoglobin": "LOW", "TSH": "HIGH", "Glucose": "NORMAL", "LDL": "NORMAL", "Note": "UNKNOWN"}
    assert r["abnormalCount"] == 2
    assert r["needsPromptAttention"] is True       # TSH 9.2 > 1.5 x 4.0


def _photo_bytes(size=(3000, 2200)):
    im = Image.new("RGB", size, (250, 248, 240))
    ImageDraw.Draw(im).text((50, 50), "Haemoglobin 9.8 g/dL 11.5-15.5", fill=(0, 0, 0))
    buf = io.BytesIO(); im.save(buf, "PNG"); return buf.getvalue()


def _text_pdf_bytes():
    text = "BT /F1 11 Tf 40 760 Td (CITY LAB REPORT  Haemoglobin 9.8 g/dL  Reference 11.5 - 15.5  TSH 5.9 mIU/L 0.4 - 4.0 " \
           "Fasting Glucose 88 mg/dL 70 - 100) Tj ET"
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            f"<< /Length {len(text)} >>\nstream\n{text}\nendstream", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out, offs = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offs.append(len(out)); out += f"{i} 0 obj\n{o}\nendobj\n".encode()
    x = len(out)
    out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode() + "".join(f"{o:010d} 00000 n \n" for o in offs).encode()
    out += f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF".encode()
    return out


@pytest.fixture
def fake_nvidia(monkeypatch):
    calls = []
    def fake(content):
        calls.append(("vision" if isinstance(content, list) else "text", content)); return dict(RAW)
    monkeypatch.setattr(rx, "ask_model", fake)
    return calls


def test_photo_is_resized_under_inline_limit_and_uses_vision(fake_nvidia):
    r = rx.extract_report(_photo_bytes(), "image/png")
    assert r["source"] == "photo" and r["abnormalCount"] == 2
    model, content = fake_nvidia[0]
    assert model == "vision"      # one unclear line -> local parse not trusted -> model
    b64 = content[1]["image_url"]["url"].split(",", 1)[1]
    assert len(b64) * 3 / 4 <= rx.MAX_INLINE_IMAGE


def test_text_pdf_is_parsed_locally_without_model(fake_nvidia):
    r = rx.extract_report(_text_pdf_bytes(), "application/pdf")
    assert r["source"] == "pdf-text" and r["engine"] == "local" and fake_nvidia == []
    st = {t["name"]: (t["value"], t["status"]) for t in r["tests"]}
    assert st == {"Haemoglobin": ("9.8", "LOW"), "TSH": ("5.9", "HIGH"), "Fasting Glucose": ("88", "NORMAL")}


def test_scanned_pdf_uses_vision(fake_nvidia):
    buf = io.BytesIO(); Image.open(io.BytesIO(_photo_bytes((1200, 900)))).save(buf, "PDF")
    r = rx.extract_report(buf.getvalue(), "application/pdf")
    assert r["source"] == "pdf-scan" and fake_nvidia[0][0] == "vision"


def test_rejects_bad_files(monkeypatch):
    with pytest.raises(rx.ExtractionError):
        rx.extract_report(b"", "image/png")
    with pytest.raises(rx.ExtractionError):
        rx.extract_report(b"hello", "text/plain")
    with pytest.raises(rx.ExtractionError):
        rx.extract_report(b"x" * (rx.MAX_BYTES + 1), "image/png")
    monkeypatch.setattr(rx, "ask_model", lambda *a: {"isMedicalReport": False, "tests": []})
    with pytest.raises(rx.ExtractionError):
        rx.extract_report(_photo_bytes((800, 600)), "image/png")


def test_reminder_proposal_validation():
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    ctx = {"today": date.today().isoformat()}
    r = propose_reminder(ctx, {"title": "Iron tablet", "type": "MEDICINE", "first_due_local": f"{tomorrow}T14:00", "repeat": "DAILY"})
    assert r["repeat"] == "DAILY" and r["firstDueLocal"].endswith("14:00") and r["reminderType"] == "MEDICINE"
    for bad in ({"title": "", "type": "MEDICINE", "first_due_local": f"{tomorrow}T14:00", "repeat": "DAILY"},
                {"title": "x", "type": "PILL", "first_due_local": f"{tomorrow}T14:00", "repeat": "DAILY"},
                {"title": "x", "type": "TEST", "first_due_local": "2020-01-01T09:00", "repeat": "NONE"},
                {"title": "x", "type": "TEST", "first_due_local": f"{tomorrow} 9am", "repeat": "NONE"}):
        with pytest.raises(ValueError):
            propose_reminder(ctx, bad)


def test_reminder_dates_computed_in_code_and_repeat_normalised():
    ctx = {"today": "2026-11-18"}
    r = propose_reminder(ctx, {"title": "Repeat Haemoglobin", "type": "TEST", "after_weeks": 4, "time": "09:00", "repeat": "NONE"})
    assert r["firstDueLocal"] == "2026-12-16T09:00" and r["repeat"] == "NONE"
    r = propose_reminder(ctx, {"title": "Iron tablet", "type": "MEDICINE", "after_days": 0, "time": "14:00", "repeat": "NONE",
                               "notes": "One daily after lunch"})
    assert r["firstDueLocal"] == "2026-11-18T14:00" and r["repeat"] == "DAILY"
    r = propose_reminder(ctx, {"title": "Vitamin D", "type": "MEDICINE", "after_days": 1, "time": "08:00", "repeat": "NONE",
                               "notes": "once a week"})
    assert r["repeat"] == "WEEKLY"
    with pytest.raises(ValueError):
        propose_reminder(ctx, {"title": "x", "type": "TEST", "after_days": 1, "time": "25:00", "repeat": "NONE"})


def test_saved_reports_summary():
    import json
    ctx = {"reports": [{"title": "CBC", "reportDate": "2026-10-01",
                        "testsJson": json.dumps([{"name": "Hb", "value": "9", "status": "LOW"}, {"name": "Glu", "status": "NORMAL"}])}]}
    assert get_my_saved_reports(ctx, {})["reports"][0]["abnormal"] == [{"name": "Hb", "value": "9", "unit": None, "status": "LOW"}]


def test_analyze_endpoint_returns_422_for_non_report(monkeypatch):
    monkeypatch.setattr(rx, "ask_model", lambda *a: {"isMedicalReport": False, "tests": []})
    c = TestClient(app)
    r = c.post("/api/v1/agents/report/analyze", data={"userId": "u1"},
               files={"file": ("x.png", _photo_bytes((800, 600)), "image/png")})
    assert r.status_code == 422 and "report" in r.json()["detail"]


def test_analyze_does_not_block_event_loop(monkeypatch):
    """While a slow analysis runs, other requests (e.g. /health) must still be served."""
    import threading, time
    def slow(*a):
        time.sleep(3.0); return dict(RAW)
    monkeypatch.setattr(rx, "ask_model", slow)
    import app.agents.report as rep_mod
    monkeypatch.setattr(rep_mod.report_agent, "chat", lambda *a: {"reply": "ok", "proposals": [], "toolsUsed": []})
    import uvicorn, httpx
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8765, log_level="error"))
    th = threading.Thread(target=server.run, daemon=True); th.start()
    for _ in range(200):          # up to 10 s for the server to start (slow CI / Windows)
        if server.started: break
        time.sleep(0.05)
    assert server.started, "test server did not start"
    try:
        t = threading.Thread(target=lambda: httpx.post("http://127.0.0.1:8765/api/v1/agents/report/analyze",
                             data={"userId": "u1"}, files={"file": ("x.png", _photo_bytes((800, 600)), "image/png")}, timeout=10))
        t.start(); time.sleep(0.3)
        start = time.time(); r = httpx.get("http://127.0.0.1:8765/health", timeout=5)
        assert r.status_code == 200 and time.time() - start < 1.5   # blocking would take ~2.7 s
        t.join()
    finally:
        server.should_exit = True; th.join(timeout=5)


def test_urgency_enforced_in_code():
    from app.agents.report import enforce_urgency, URGENT_SENTENCE
    urgent = {"needsPromptAttention": True}
    out = enforce_urgency("Please discuss these results with your doctor at your next visit.", urgent)
    assert "next visit" not in out and "doctor soon" in out and URGENT_SENTENCE in out
    out = enforce_urgency("Discuss with your doctor at your next appointment or sooner if you have any concerns.", urgent)
    assert "next appointment" not in out
    assert enforce_urgency("See your doctor at your next visit.", {"needsPromptAttention": False}).endswith("next visit.")


def test_local_parse_hands_over_when_a_value_is_missing():
    from app.agents import local_extract as lx
    ok, _ = lx.parse_lab_lines([("Haemoglobin  9.6  g/dL  11.5-15.5", .9), ("TSH  3.1  mIU/L  0.4 - 4.0", .9),
                                ("Advice: Iron tablet after lunch. Repeat after 4 weeks.", .9)])
    assert [t["name"] for t in ok["tests"]] == ["Haemoglobin", "TSH"] and ok["advice"].startswith("Iron")
    missing, why = lx.parse_lab_lines([("Haemoglobin  9.6  g/dL  11.5-15.5", .9), ("Ferritin  ng/mL  15-150", .9),
                                       ("TSH  3.1  mIU/L  0.4 - 4.0", .9)])
    assert missing is None and "15-150" in why
    blurry, why = lx.parse_lab_lines([("Haemoglobin  9.6  g/dL  11.5-15.5", .4), ("TSH  3.1  mIU/L  0.4 - 4.0", .9)])
    assert blurry is None and "confidence" in why


def test_nvidia_failure_falls_back_to_groq(monkeypatch):
    import httpx
    from app.config import settings
    monkeypatch.setattr(settings, "groq_api_key", "g-key")
    used = []
    def call(provider, content, vision):
        used.append(provider)
        if provider == "nvidia":
            raise httpx.HTTPStatusError("429", request=httpx.Request("POST", "http://x"), response=httpx.Response(429))
        return {"ok": True}
    monkeypatch.setattr(rx, "_call", call)
    assert rx.ask_model("JSON please") == {"ok": True, "_provider": "groq"} and used == ["nvidia", "groq"]
    monkeypatch.setattr(settings, "groq_api_key", "")
    monkeypatch.setattr(settings, "nvidia_api_key", "")
    monkeypatch.setattr(rx, "_call", lambda p, c, v: (_ for _ in ()).throw(rx.AgentNotConfigured(f"{p} is not configured")))
    with pytest.raises(rx.AgentNotConfigured):
        rx.ask_model("x")


def test_appointment_proposal_only_for_approved_hospital_and_free_slot():
    from app.agents.report import propose_appointment, get_my_care_hospital
    approved = {"careHospital": {"registrationStatus": "APPROVED", "hospitalId": "h1", "hospitalName": "Test Hospital",
                                 "doctorName": "Dr. A", "freeSlots": [{"date": "2026-12-05", "freeTimes": ["10:00", "10:30"]}]}}
    p = propose_appointment(approved, {"date": "2026-12-05", "time": "10:30", "purpose": "Antenatal check-up"})
    assert p["hospitalId"] == "h1" and p["appointmentTime"] == "10:30" and p["visitType"] == "IN_PERSON"
    with pytest.raises(ValueError):   # time not free
        propose_appointment(approved, {"date": "2026-12-05", "time": "11:00", "purpose": "x"})
    with pytest.raises(ValueError):   # day without slots
        propose_appointment(approved, {"date": "2026-12-06", "time": "10:00", "purpose": "x"})
    pending = {"careHospital": {"registrationStatus": "PENDING_APPROVAL"}}
    with pytest.raises(ValueError):
        propose_appointment(pending, {"date": "2026-12-05", "time": "10:00", "purpose": "x"})
    assert "register" in get_my_care_hospital(pending, {})["note"]
