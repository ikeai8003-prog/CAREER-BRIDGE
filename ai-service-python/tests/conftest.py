import pytest
from app.config import settings


@pytest.fixture(autouse=True)
def _isolate_from_local_env(monkeypatch):
    """Tests must not depend on a developer's local .env (internal key, real API keys)."""
    monkeypatch.setattr(settings, "internal_service_key", "")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    monkeypatch.setattr(settings, "openai_api_key", "")
    monkeypatch.setattr(settings, "nvidia_api_key", "test-key")
    monkeypatch.setattr(settings, "groq_api_key", "")


@pytest.fixture(autouse=True, scope="session")
def _isolated_agent_memory(tmp_path_factory):
    """Tests use their own chat-memory database, never the app's real data/agent_memory.sqlite."""
    from app.agents import llm
    original = settings.agent_memory_path
    settings.agent_memory_path = str(tmp_path_factory.mktemp("memory") / "agent_memory.sqlite")
    llm.get_checkpointer.cache_clear()
    yield
    settings.agent_memory_path = original
    llm.get_checkpointer.cache_clear()
