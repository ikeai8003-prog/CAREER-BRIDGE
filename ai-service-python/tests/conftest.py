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
