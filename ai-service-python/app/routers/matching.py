from typing import Any, Dict, List
from fastapi import APIRouter

from app.services.job_matcher import (
    analyze_skill_gap,
    rank_candidates_for_job,
    recommend_jobs_for_candidate,
)

router = APIRouter(prefix="/api/v1/matching", tags=["Job Matching & Ranking"])


@router.post("/recommend-jobs")
async def recommend_jobs(payload: Dict[str, Any]):
    # Supports both nested { candidate, jobs, topK } and flat Spring Boot payload
    candidate = payload.get("candidate") if isinstance(payload.get("candidate"), dict) else payload
    jobs: List[Dict[str, Any]] = payload.get("jobs") if isinstance(payload.get("jobs"), list) else []
    top_k = int(payload.get("topK") or 20)
    recs = recommend_jobs_for_candidate(candidate, jobs, top_k=top_k)
    return {
        "recommendations": recs,
        "totalEvaluated": len(jobs),
        "model": "tfidf-hybrid-skill-matcher-v1",
    }


@router.post("/rank-candidates")
async def rank_candidates(payload: Dict[str, Any]):
    job = payload.get("job") if isinstance(payload.get("job"), dict) else {}
    candidates: List[Dict[str, Any]] = payload.get("candidates") if isinstance(payload.get("candidates"), list) else []
    ranked = rank_candidates_for_job(job, candidates)
    return {
        "jobId": job.get("id", ""),
        "jobTitle": job.get("title", ""),
        "rankedCandidates": ranked,
        "totalCandidates": len(candidates),
        "model": "tfidf-candidate-ranker-v1",
    }


@router.post("/skill-gap")
async def skill_gap(payload: Dict[str, Any]):
    target_role = str(payload.get("targetRole") or "Software & Product Specialist")
    raw_skills = str(payload.get("skills") or payload.get("currentSkills") or "")
    target_skills = payload.get("targetSkills") if isinstance(payload.get("targetSkills"), list) else None
    return analyze_skill_gap(target_role, raw_skills, target_skills)

