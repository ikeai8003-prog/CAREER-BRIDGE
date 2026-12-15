"""Training content for the Career assistant: plain-language lessons and exam questions.

Questions come from a pluggable source. Today the only source is "ai_sample" (the model writes sample questions,
validated in code). A question bank supplied later can be added as another source without changing callers.
Answer keys are returned only to Spring (server side); the app never receives them before grading.
"""
from __future__ import annotations

import random
from typing import Any, Callable, Dict, List

from app.agents import report_extract as rx

LESSON_PROMPT = """You are a patient tutor helping a woman return to work after a career break.
Write ONE short lesson in simple English for the module below. Assume she is starting again from the basics.
Return JSON only: {{"title": string, "sections": [{{"heading": string, "body": string}}] (3-5 sections, each 60-120 words,
use short paragraphs and "- " bullet lines where useful), "keyTerms": [{{"term": string, "meaning": string}}] (3-6),
"tryThis": string (one small practical exercise she can do in 15 minutes)}}
Facts must be standard, widely accepted knowledge for the field. No made-up statistics, tools or company names.

Track: {track}
Module: {module}
Learning objectives: {objectives}
Her background: {background}"""

QUESTION_PROMPT = """Write {n} multiple-choice questions that test the objectives below at beginner-to-intermediate level.
Return JSON only: {{"questions": [{{"question": string, "options": [4 different strings], "answer_index": 0-3,
"explanation": string (one sentence why)}}]}}
Exactly one option must be correct. Questions must be answerable from standard knowledge of the topic. No trick questions.

Track: {track}
Topic: {topic}
Objectives: {objectives}"""


class TrainingContentError(ValueError):
    """The generated content did not pass validation."""


def _clean_text(v: Any, n: int) -> str:
    return str(v or "").strip()[:n]


def validate_lesson(raw: Dict[str, Any]) -> Dict[str, Any]:
    sections = [{"heading": _clean_text(s.get("heading"), 120), "body": _clean_text(s.get("body"), 1500)}
                for s in (raw.get("sections") or []) if isinstance(s, dict) and s.get("heading") and s.get("body")]
    if len(sections) < 2:
        raise TrainingContentError("Lesson needs at least 2 sections")
    terms = [{"term": _clean_text(t.get("term"), 60), "meaning": _clean_text(t.get("meaning"), 240)}
             for t in (raw.get("keyTerms") or []) if isinstance(t, dict) and t.get("term") and t.get("meaning")][:6]
    return {"title": _clean_text(raw.get("title"), 160) or "Lesson", "sections": sections[:5], "keyTerms": terms,
            "tryThis": _clean_text(raw.get("tryThis"), 600)}


def validate_questions(raw: Dict[str, Any], n: int) -> List[Dict[str, Any]]:
    out, seen = [], set()
    for q in raw.get("questions") or []:
        if not isinstance(q, dict):
            continue
        text = _clean_text(q.get("question"), 300)
        opts = [_clean_text(o, 160) for o in (q.get("options") or [])]
        idx = q.get("answer_index")
        if not text or text.lower() in seen or len(opts) != 4 or len(set(o.lower() for o in opts)) != 4 or not all(opts) \
                or not isinstance(idx, int) or not 0 <= idx <= 3:
            continue
        seen.add(text.lower())
        out.append({"question": text, "options": opts, "answerIndex": idx, "explanation": _clean_text(q.get("explanation"), 300)})
    if len(out) < max(3, n - 1):   # allow one bad question to be dropped
        raise TrainingContentError("Not enough valid questions were generated")
    return out[:n]


def shuffle_options(qs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Shuffle in code so the right answer is not always in the same place."""
    for q in qs:
        correct = q["options"][q["answerIndex"]]
        random.shuffle(q["options"])
        q["answerIndex"] = q["options"].index(correct)
    random.shuffle(qs)
    return qs


def _ai_sample(track: str, topic: str, objectives: List[str], n: int) -> List[Dict[str, Any]]:
    raw = rx.ask_model(QUESTION_PROMPT.format(n=n + 1, track=track, topic=topic, objectives="; ".join(objectives)))
    return shuffle_options(validate_questions(raw, n))


# name -> function(track, topic, objectives, n). Add the provided question bank here later.
QUESTION_SOURCES: Dict[str, Callable[[str, str, List[str], int], List[Dict[str, Any]]]] = {"ai_sample": _ai_sample}


def questions(track: str, topic: str, objectives: List[str], n: int, source: str = "ai_sample") -> Dict[str, Any]:
    fn = QUESTION_SOURCES.get(source)
    if fn is None:
        raise TrainingContentError(f"Unknown question source: {source}")
    return {"questions": fn(track, topic, objectives, max(3, min(n, 15))), "source": source}


def lesson(track: str, module: str, objectives: List[str], background: str) -> Dict[str, Any]:
    raw = rx.ask_model(LESSON_PROMPT.format(track=track, module=module, objectives="; ".join(objectives),
                                            background=background or "not given"))
    out = validate_lesson(raw)
    out["provider"] = raw.get("_provider")
    return out
