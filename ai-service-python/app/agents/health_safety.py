"""Deterministic health safety rules (runs BEFORE any model call).

Follows the AI Health Agent plan: emergency red flags stop routine processing and return a fixed instruction
immediately; symptom urgency is decided here, never by the model. These rules are conservative examples and must be
reviewed by a qualified clinician before real-world use. A non-match is never proof that she is safe.
"""
from __future__ import annotations

import re
from typing import Dict, List, Optional

RULESET_VERSION = "2026-12-02.1"
EMERGENCY_NUMBER = "112"   # India national emergency number; make configurable per location before wider use

DISCLAIMERS = {
    "general": "This tool provides general information and organisation support. It does not provide a medical diagnosis "
               "or replace advice from a qualified healthcare professional.",
    "symptoms": "This guidance is not a diagnosis. If symptoms are severe, rapidly worsening or concerning, seek medical care.",
    "lab": "This summary may contain extraction or interpretation errors. Review the original report and discuss results "
           "with your clinician.",
    "medication": "Use medication only as directed by your prescriber or the official medicine instructions. Do not start, "
                  "stop or change a dose based on this tool.",
}

# (id, label, pattern). Patterns are phrase-level, not single keywords.
_EMERGENCY: List[tuple] = [
    ("chest_pain", "chest pain or pressure", r"\b(chest (pain|pressure|tightness)|pain in (my|the) chest|crushing chest)"),
    ("breathing", "severe difficulty breathing", r"\b(can'?t breathe|cannot breathe|unable to breathe|struggling to breathe|"
                                                 r"severe(ly)? (short(ness)? of breath|breathless)|gasping for (air|breath))"),
    ("blue_lips", "blue or grey lips", r"\b(blue|grey|gray) (lips|face)\b"),
    ("collapse", "collapse or fainting", r"\b(collapsed|passed out|fainted|unconscious|not waking|can'?t stay awake)\b"),
    ("seizure", "seizure or fits", r"\b(seizure|seizures|convulsion|convulsions|having fits|fitting)\b"),
    ("confusion", "sudden confusion", r"\b(sudden(ly)? confus|new confusion|very confused)\b"),
    ("stroke", "signs of stroke", r"\b(face (is )?drooping|slurred speech|one side (of my body )?(is )?(weak|numb)|sudden numbness)\b"),
    ("heavy_bleeding", "heavy bleeding", r"\b(heavy|lot of|lots of|severe|soaking|gushing) (vaginal )?bleed"),
    ("severe_abdominal", "severe abdominal pain", r"\b(severe|unbearable|very bad|intense) (abdominal|stomach|belly|tummy) pain"),
    ("severe_headache", "severe headache or vision changes", r"\b(severe|worst|unbearable) headache|blurred vision|"
                                                             r"vision (changes|loss)|seeing (spots|flashes)"),
    ("baby_movement", "baby moving less or not moving", r"\b(baby|bub) (is )?(not moving|moving less|stopped moving|hasn'?t moved)|"
                                                        r"(reduced|less|no) (fetal|foetal|baby) movement"),
    ("waters_early", "waters breaking early", r"\b(water(s)? (broke|breaking|has broken)|leaking fluid)\b"),
    ("suicidal", "thoughts of self-harm", r"\b(kill myself|end my life|suicid|self[- ]harm|hurt myself|want to die)\b"),
]
_NEGATION = re.compile(r"\b(no|not|without|never|don'?t have|do not have|denies)\b[^.,;!?]{0,25}$", re.IGNORECASE)

# Prompt-clinic signals (contact a doctor today / soon) - only used inside the symptom check.
_PROMPT_CLINIC: List[tuple] = [
    ("fever", r"\b(fever|temperature|high temp)\b"),
    ("vomiting", r"\b(vomit|throwing up|can'?t keep (food|water|anything) down)\b"),
    ("burning_urine", r"\b(burning (when|while) (i )?pee|pain (when|while) (i )?urinat|burning urin)"),
    ("swelling", r"\b(sudden|severe) swelling|swollen (face|hands)\b"),
    ("bleeding", r"\b(bleed|bleeding|spotting)\b"),
    ("pain", r"\b(pain|cramp|cramps)\b"),
]


def _matches(text: str, pattern: str) -> bool:
    for m in re.finditer(pattern, text, re.IGNORECASE):
        before = text[max(0, m.start() - 40):m.start()]
        if not _NEGATION.search(before):    # "no chest pain" does not trigger
            return True
    return False


def emergency_flags(text: str) -> List[str]:
    t = " ".join(str(text or "").split())
    return [label for _id, label, pat in _EMERGENCY if _matches(t, pat)]


def emergency_reply(flags: List[str]) -> str:
    return (f"**This could be an emergency ({', '.join(flags)}). Call {EMERGENCY_NUMBER} now or go to the nearest "
            f"emergency department.** If you are pregnant or recently gave birth, tell them. Do not wait for an online answer.\n\n"
            f"{DISCLAIMERS['symptoms']}")


def precheck(message: str) -> Optional[Dict[str, str]]:
    """Run before the model. Returns a fixed emergency reply, or None for routine processing."""
    flags = emergency_flags(message)
    if not flags:
        return None
    return {"reply": emergency_reply(flags), "urgency": "emergency", "rulesetVersion": RULESET_VERSION}


def assess_symptoms(description: str, duration_days: Optional[float] = None, severity: Optional[int] = None,
                    pregnant: bool = False) -> Dict[str, object]:
    """Urgency category decided in code: emergency | prompt_clinic | self_care."""
    flags = emergency_flags(description)
    if flags:
        return {"urgency": "emergency", "reasons": flags,
                "nextStep": f"Call {EMERGENCY_NUMBER} now or go to the nearest emergency department.",
                "disclaimer": DISCLAIMERS["symptoms"], "rulesetVersion": RULESET_VERSION}
    reasons = [name for name, pat in _PROMPT_CLINIC if _matches(description, pat)]
    sev = int(severity) if isinstance(severity, (int, float)) else None
    long_lasting = duration_days is not None and duration_days >= 3
    if (sev is not None and sev >= 7) or long_lasting or (pregnant and reasons):
        if sev is not None and sev >= 7:
            reasons.append("severity 7 or more out of 10")
        if long_lasting:
            reasons.append("lasting 3 days or more")
        if pregnant and reasons:
            reasons.append("pregnancy")
        return {"urgency": "prompt_clinic", "reasons": sorted(set(reasons)),
                "nextStep": "Contact your doctor or hospital today. If it gets worse, seek urgent care.",
                "disclaimer": DISCLAIMERS["symptoms"], "rulesetVersion": RULESET_VERSION}
    return {"urgency": "self_care", "reasons": reasons or ["no warning signs in what you described"],
            "nextStep": "Rest and keep an eye on it. Contact your doctor if it gets worse, does not improve, or you are worried.",
            "disclaimer": DISCLAIMERS["symptoms"], "rulesetVersion": RULESET_VERSION}
