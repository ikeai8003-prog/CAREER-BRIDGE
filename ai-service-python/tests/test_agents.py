"""Agent tests: run offline with a fake LLM (test-only); no NVIDIA calls."""
import os, tempfile
os.environ["AGENT_MEMORY_PATH"] = os.path.join(tempfile.mkdtemp(), "mem.sqlite")
os.environ.setdefault("NVIDIA_API_KEY", "test-key")

from langchain_core.messages import AIMessage
from fastapi.testclient import TestClient
import app.agents.base as base
from app.agents.career import career_agent, find_courses, propose_plan
from app.config import settings
from app.main import app


class FakeLLM:
    """Scripted model: first asks for the skill-gap tool + a plan, then answers."""
    def __init__(self): self.calls = 0
    def bind_tools(self, _tools): return self
    def invoke(self, msgs):
        self.calls += 1
        if self.calls == 1:
            return AIMessage(content="", tool_calls=[
                {"id": "1", "name": "analyze_skill_gap", "args": {}},
                {"id": "2", "name": "propose_career_plan", "args": {"title": "Plan", "phases": [{"name": "Days 1-30", "actions": ["Learn React"]}]}}])
        return AIMessage(content="<think>hidden</think>Here is your plan.")


CTX = {"profile": {"targetRole": "Frontend Developer", "skills": "HTML, CSS"}}


def test_agent_runs_tools_and_returns_proposal(monkeypatch):
    fake = FakeLLM()
    monkeypatch.setattr(base, "get_llm", lambda: fake)
    r = career_agent.chat("u1", "plan please", CTX)
    assert r["reply"].startswith("Here is your plan.") and "<think>" not in r["reply"]
    assert "Nothing is saved until you press" in r["reply"]   # a proposal always says it is not saved yet
    assert r["toolsUsed"] == ["analyze_skill_gap", "propose_career_plan"]
    assert r["proposals"][0]["title"] == "Plan"           # proposal, not a write
    assert len(career_agent.history("u1")) == 2
    career_agent.reset("u1")
    assert career_agent.history("u1") == []


def test_memory_is_per_user(monkeypatch):
    monkeypatch.setattr(base, "get_llm", lambda: FakeLLM())
    career_agent.chat("alice", "hello", CTX)
    assert career_agent.history("bob") == []


def test_courses_only_from_catalog():
    ctx = {"courses": [{"id": "c1", "title": "Modern React", "tags": "react"}]}
    assert find_courses(ctx, {"skills": ["react"]})["courses"][0]["courseId"] == "c1"
    assert find_courses(ctx, {"skills": ["cobol"]})["courses"] == []


def test_plan_requires_phases():
    import pytest
    with pytest.raises(ValueError):
        propose_plan({}, {"title": "x", "phases": []})


def test_internal_key_enforced_and_unconfigured_is_503(monkeypatch):
    client = TestClient(app)
    monkeypatch.setattr(settings, "internal_service_key", "secret")
    assert client.post("/api/v1/agents/career/chat", json={"userId": "u", "message": "hi"}).status_code == 403
    monkeypatch.setattr(settings, "nvidia_api_key", "")
    r = client.post("/api/v1/agents/career/chat", json={"userId": "u", "message": "hi"}, headers={"X-Internal-Service-Key": "secret"})
    assert r.status_code == 503 and "NVIDIA_API_KEY" in r.json()["detail"]
    assert client.post("/api/v1/agents/nope/chat", json={"userId": "u", "message": "hi"}, headers={"X-Internal-Service-Key": "secret"}).status_code == 404


def test_stream_emits_live_steps_then_final(monkeypatch):
    fake = FakeLLM()
    monkeypatch.setattr(base, "get_llm", lambda: fake)
    events = list(career_agent.stream("stream-user", "plan please", CTX))
    steps = [(e["tool"], e["status"]) for e in events if e["type"] == "step"]
    assert ("analyze_skill_gap", "start") in steps and ("analyze_skill_gap", "done") in steps
    assert ("propose_career_plan", "done") in steps
    assert steps.index(("analyze_skill_gap", "start")) < steps.index(("analyze_skill_gap", "done"))
    final = events[-1]
    assert final["type"] == "final" and final["reply"].startswith("Here is your plan.") and final["proposals"][0]["title"] == "Plan"


def test_stream_endpoint_sse(monkeypatch):
    monkeypatch.setattr(base, "get_llm", lambda: FakeLLM())
    client = TestClient(app)
    with client.stream("POST", "/api/v1/agents/career/stream", json={"userId": "sse-user", "message": "hi", "context": CTX}) as r:
        assert r.status_code == 200 and r.headers["content-type"].startswith("text/event-stream")
        body = "".join(r.iter_text())
    lines = [l for l in body.split("\n\n") if l.startswith("data: ")]
    assert '"type": "final"' in lines[-1]


def test_transient_provider_errors_are_retried():
    calls = {"n": 0}
    class Flaky:
        def invoke(self, msgs):
            calls["n"] += 1
            if calls["n"] < 3: raise Exception("[502] Bad Gateway Upstream request failed")
            return AIMessage(content="ok")
    assert base.invoke_with_retry(Flaky(), [], delays=(0, 0)).content == "ok" and calls["n"] == 3


def test_non_transient_errors_fail_fast():
    calls = {"n": 0}
    class Bad:
        def invoke(self, msgs):
            calls["n"] += 1; raise ValueError("invalid tool schema")
    import pytest
    with pytest.raises(ValueError):
        base.invoke_with_retry(Bad(), [], delays=(0, 0))
    assert calls["n"] == 1


def test_empty_answer_falls_back_to_next_provider():
    from langchain_core.messages import AIMessage as AM
    from app.agents.llm import FallbackChat

    class Fixed:
        def __init__(self, msg): self.msg = msg
        def invoke(self, msgs): return self.msg

    chat = FallbackChat([("nvidia", Fixed(AM(content=""))), ("groq", Fixed(AM(content="Answer from second provider")))])
    assert chat.invoke([]).content == "Answer from second provider"
    only = FallbackChat([("nvidia", Fixed(AM(content="")))])
    assert only.invoke([]).content == ""          # last provider's answer is returned as-is (reply text is handled later)
