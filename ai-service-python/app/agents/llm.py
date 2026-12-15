"""LLM access (NVIDIA first, Groq fallback) and persistent conversation memory for LangGraph agents."""
from __future__ import annotations

import os
import re
import sqlite3
import threading
import logging
import warnings
from functools import lru_cache

from app.config import settings

log = logging.getLogger(__name__)


class AgentNotConfigured(RuntimeError):
    """Raised when no provider credentials are set. Agents never fall back to canned answers."""


def _nvidia_chat():
    from langchain_nvidia_ai_endpoints import ChatNVIDIA

    return ChatNVIDIA(model=settings.nvidia_model, api_key=settings.nvidia_api_key, base_url=settings.nvidia_base_url,
                      temperature=0.4, top_p=0.95, max_completion_tokens=1200)


def _groq_chat():
    from langchain_groq import ChatGroq

    kw = {"reasoning_effort": "low"} if "gpt-oss" in settings.groq_model else {}
    return ChatGroq(model=settings.groq_model, api_key=settings.groq_api_key, temperature=0.4, max_tokens=1200, **kw)


class FallbackChat:
    """Tries each configured provider in order (default NVIDIA, then Groq). Same bind_tools/invoke surface."""

    def __init__(self, models):
        self.models = models  # [(name, chat_model)]

    def bind_tools(self, tools):
        return FallbackChat([(n, m.bind_tools(tools)) for n, m in self.models])

    def invoke(self, msgs):
        last, result = None, None
        for i, (name, m) in enumerate(self.models):
            try:
                result = m.invoke(msgs)
            except Exception as exc:  # noqa: BLE001 - try the next provider
                log.warning("%s chat failed, trying next provider: %s", name, str(exc)[:200])
                last = exc
                continue
            empty = not clean_reply(getattr(result, "content", "")) and not getattr(result, "tool_calls", None)
            if empty and i < len(self.models) - 1:
                log.warning("%s returned an empty answer, trying next provider", name)
                continue
            return result
        if result is not None:
            return result
        raise last


def get_llm():
    builders = {"nvidia": (settings.nvidia_api_key, _nvidia_chat), "groq": (settings.groq_api_key, _groq_chat)}
    models = [(n, builders[n][1]()) for n in (p.strip() for p in settings.ai_text_providers.split(","))
              if n in builders and builders[n][0]]
    if not models:
        raise AgentNotConfigured("AI agents are not configured: set NVIDIA_API_KEY or GROQ_API_KEY in ai-service-python/.env")
    return models[0][1] if len(models) == 1 else FallbackChat(models)


_lock = threading.Lock()
# Newer NVIDIA models are not yet in the client's static model list; inference works fine.
warnings.filterwarnings("ignore", message=r".*type is unknown and inference may fail.*")


@lru_cache(maxsize=1)
def get_checkpointer():
    """SQLite-backed LangGraph memory so conversations survive restarts."""
    from langgraph.checkpoint.sqlite import SqliteSaver

    path = settings.agent_memory_path
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False)
    return SqliteSaver(conn)


_THINK = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)


def clean_reply(text) -> str:
    if isinstance(text, list):  # content blocks
        text = " ".join(str(b.get("text", "")) if isinstance(b, dict) else str(b) for b in text)
    return _THINK.sub("", str(text or "")).strip()
