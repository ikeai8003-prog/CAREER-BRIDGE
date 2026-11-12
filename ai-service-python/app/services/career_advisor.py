from typing import Any, Dict, List
import httpx

from app.config import settings
from app.services.nlp_skills import normalize_skill_list


async def generate_career_advice(payload: Dict[str, Any]) -> Dict[str, Any]:
    question = str(payload.get("message") or payload.get("query") or "How should I structure my career return?").strip()
    target_role = str(payload.get("targetRole") or "Technology / Business Specialist")
    situation = str(payload.get("lifeSituation") or "CAREER_BREAK_RETURN")
    skills = normalize_skill_list(str(payload.get("skills") or ""))
    break_duration = str(payload.get("breakDuration") or "career break")

    if settings.gemini_api_key:
        try:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-1.5-flash:generateContent?key={settings.gemini_api_key}"
            )
            prompt = (
                "You are Career Bridge AI Coach supporting women navigating pregnancy, maternity leave, or returning after a career break.\n"
                f"Context: LifeStage={situation}, TargetRole={target_role}, Skills={', '.join(skills) or 'General'}, Break={break_duration}.\n"
                f"Question: {question}\n"
                "Provide warm, actionable, concise guidance in under 180 words."
            )
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(url, json={"contents": [{"parts": [{"text": prompt}]}]})
                if resp.status_code == 200:
                    data = resp.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {
                        "advice": text,
                        "response": text,
                        "provider": "gemini-1.5-flash",
                        "suggestions": [
                            f"Refresh top skills for {target_role}",
                            "Update your Career Gap Passport milestones",
                            "Review AI-matched Verified Returnships",
                        ],
                    }
        except Exception:
            pass

    if settings.openai_api_key:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [
                            {
                                "role": "system",
                                "content": "You are Career Bridge AI Coach for returning professionals and expectant mothers. Keep advice supportive and practical.",
                            },
                            {
                                "role": "user",
                                "content": f"Stage={situation}, Target={target_role}, Skills={skills}. Question: {question}",
                            },
                        ],
                        "max_tokens": 280,
                    },
                )
                if resp.status_code == 200:
                    text = resp.json()["choices"][0]["message"]["content"]
                    return {
                        "advice": text,
                        "response": text,
                        "provider": "openai-gpt-4o-mini",
                        "suggestions": [
                            "Highlight transferable project & leadership skills",
                            "Apply with Career Gap Passport enabled",
                        ],
                    }
        except Exception:
            pass

    # Deterministic domain-aware advisor fallback (always works offline)
    if situation == "PREGNANT":
        advice = (
            f"For your pregnancy stage while planning toward {target_role}, prioritize flexible/remote roles, "
            "track regular antenatal checkups in the Maternal Care Portal, and build low-stress learning momentum "
            "around your core skills (" + (", ".join(skills[:3]) or "domain strengths") + ")."
        )
    elif situation == "MATERNITY_LEAVE":
        advice = (
            f"During maternity leave, prepare smoothly for re-entry into {target_role} with 20-minute micro-learning "
            "modules, organize your Career Gap Passport milestones, and explore Returnship cohorts starting around your return date."
        )
    else:
        advice = (
            f"For your transition back into {target_role} after a {break_duration}, frame your break confidently "
            "through structured Career Gap Passport milestones, refresh 1-2 modern stack tools, and target Verified Returnships "
            "leveraging your existing strengths in " + (", ".join(skills[:4]) or "problem solving and delivery") + "."
        )

    return {
        "advice": advice,
        "response": advice,
        "provider": "careerbridge-rule-nlp-v1",
        "suggestions": [
            "Upload your resume to auto-extract & sync skills",
            "Check AI Recommended Jobs for top skill matches",
            "Run Interview Prep tailored to your target role",
        ],
    }


def generate_interview_prep(payload: Dict[str, Any]) -> Dict[str, Any]:
    role = str(payload.get("targetRole") or "Software & Product Specialist")
    break_dur = str(payload.get("breakDuration") or "career break")
    skills = normalize_skill_list(str(payload.get("skills") or ""))
    skill_str = ", ".join(skills[:3]) if skills else "your core stack"

    questions: List[Dict[str, str]] = [
        {
            "question": f"Tell me about your recent work or refreshers in {skill_str} while preparing for {role}.",
            "tip": "Anchor with a concrete recent project, certification, or architecture tradeoff you studied.",
        },
        {
            "question": f"How would you describe your {break_dur} and what makes you ready to contribute now?",
            "tip": "Keep it forward-looking in 2 sentences: highlight organizational leadership, upskilling, and immediate availability.",
        },
        {
            "question": "Walk us through a production bug or cross-team bottleneck you resolved before your break.",
            "tip": "Use STAR (Situation, Task, Action, Result) and quantify latency, quality, or business metrics.",
        },
        {
            "question": "How do you prioritize onboarding milestones in your first 30/60/90 days?",
            "tip": "Show structured ownership: codebase discovery (30d), feature delivery (60d), system leadership (90d).",
        },
    ]
    return {
        "targetRole": role,
        "provider": "careerbridge-interview-coach-v1",
        "questions": questions,
    }

