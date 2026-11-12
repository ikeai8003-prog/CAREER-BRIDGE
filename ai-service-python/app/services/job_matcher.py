import math
import re
from collections import Counter
from typing import Any, Dict, List

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    _HAS_SKLEARN = True
except ImportError:
    _HAS_SKLEARN = False

from app.services.nlp_skills import (
    extract_skills_from_text,
    get_benchmark_skills,
    normalize_skill_list,
)

_STOPWORDS = {"a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "it", "of", "on", "or", "the", "to", "with"}


def _tokenize_ngrams(text: str) -> List[str]:
    tokens = [t for t in re.findall(r"[a-z0-9+#.]{2,}", (text or "").lower()) if t not in _STOPWORDS]
    bigrams = [f"{tokens[i]} {tokens[i + 1]}" for i in range(len(tokens) - 1)]
    return tokens + bigrams


def _compute_tfidf_similarities(anchor_text: str, candidate_texts: List[str]) -> List[float]:
    if not candidate_texts:
        return []
    docs = [anchor_text or "general career returner"] + [t or "job role" for t in candidate_texts]
    if _HAS_SKLEARN:
        try:
            vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=3000)
            matrix = vectorizer.fit_transform(docs)
            sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
            return [float(max(0.0, min(1.0, s))) for s in sims]
        except Exception:
            pass

    # Pure-Python TF-IDF (unigram + bigram) cosine similarity fallback
    tokenized = [_tokenize_ngrams(d) for d in docs]
    n_docs = len(tokenized)
    df: Counter[str] = Counter()
    for toks in tokenized:
        df.update(set(toks))

    def vectorize(toks: List[str]) -> Dict[str, float]:
        tf = Counter(toks)
        total = max(1, len(toks))
        return {
            term: (cnt / total) * (math.log((1 + n_docs) / (1 + df[term])) + 1.0)
            for term, cnt in tf.items()
        }

    anchor_vec = vectorize(tokenized[0])
    anchor_norm = math.sqrt(sum(v * v for v in anchor_vec.values())) or 1.0
    scores: List[float] = []
    for toks in tokenized[1:]:
        cand_vec = vectorize(toks)
        cand_norm = math.sqrt(sum(v * v for v in cand_vec.values())) or 1.0
        dot = sum(val * cand_vec.get(term, 0.0) for term, val in anchor_vec.items())
        scores.append(max(0.0, min(1.0, dot / (anchor_norm * cand_norm))))
    return scores


def _skill_overlap(candidate_skills: List[str], required_skills: List[str]):
    cand_lower = {s.lower() for s in candidate_skills}
    matched: List[str] = []
    missing: List[str] = []
    for req in required_skills:
        req_l = req.lower()
        hit = any(req_l == c or req_l in c or c in req_l for c in cand_lower)
        if hit:
            matched.append(req)
        else:
            missing.append(req)
    ratio = (len(matched) / len(required_skills)) if required_skills else 0.55
    return matched, missing, ratio


def recommend_jobs_for_candidate(candidate: Dict[str, Any], jobs: List[Dict[str, Any]], top_k: int = 10) -> List[Dict[str, Any]]:
    if not jobs:
        return []

    cand_skills = normalize_skill_list(str(candidate.get("candidateSkills") or candidate.get("skills") or ""))
    candidate_doc = " ".join(
        filter(
            None,
            [
                str(candidate.get("targetRole") or ""),
                str(candidate.get("previousRole") or ""),
                " ".join(cand_skills),
                str(candidate.get("bio") or ""),
                str(candidate.get("resumeText") or ""),
            ],
        )
    )
    job_docs = [
        " ".join(
            filter(
                None,
                [
                    str(j.get("title") or ""),
                    str(j.get("requiredSkills") or ""),
                    str(j.get("description") or ""),
                    str(j.get("requirements") or ""),
                ],
            )
        )
        for j in jobs
    ]
    tfidf_scores = _compute_tfidf_similarities(candidate_doc, job_docs)

    cand_exp = int(candidate.get("yearsExperience") or 0)
    cand_work_pref = str(candidate.get("workPreference") or "").upper()
    target_role = str(candidate.get("targetRole") or "").lower()

    results: List[Dict[str, Any]] = []
    for idx, job in enumerate(jobs):
        req_skills = normalize_skill_list(str(job.get("requiredSkills") or ""))
        if not req_skills:
            req_skills, _ = extract_skills_from_text(str(job.get("description") or ""))
        matched, missing, overlap_ratio = _skill_overlap(cand_skills, req_skills)
        sem_sim = tfidf_scores[idx]

        # Weighted hybrid ML score: 55% exact skill overlap + 30% TF-IDF semantic similarity + 15% contextual alignment
        title_bonus = 0.08 if target_role and target_role in str(job.get("title") or "").lower() else 0.0
        work_bonus = 0.05 if cand_work_pref and cand_work_pref == str(job.get("workMode") or "").upper() else 0.0
        min_exp = int(job.get("minExperienceYears") or 0)
        exp_factor = 0.07 if cand_exp >= min_exp else max(0.0, 0.07 - 0.02 * (min_exp - cand_exp))

        raw_score = (0.55 * overlap_ratio) + (0.30 * sem_sim) + title_bonus + work_bonus + exp_factor
        match_score = int(max(25, min(99, round(raw_score * 100))))

        reasons: List[str] = []
        if matched:
            reasons.append(f"Matched {len(matched)} of {len(req_skills) or len(matched)} skills: {', '.join(matched[:4])}")
        if title_bonus > 0:
            reasons.append("Strong role title alignment with your target role")
        if work_bonus > 0:
            reasons.append(f"Matches your {cand_work_pref.lower()} work preference")
        if not reasons:
            reasons.append("Returnship-friendly role matching your career readiness profile")

        results.append(
            {
                "jobId": job.get("id"),
                "title": job.get("title"),
                "companyName": job.get("companyName"),
                "matchScore": match_score,
                "semanticSimilarity": round(sem_sim, 4),
                "skillOverlapScore": round(overlap_ratio, 4),
                "matchedSkills": matched,
                "missingSkills": missing,
                "reasons": reasons,
            }
        )

    results.sort(key=lambda r: (r["matchScore"], r["skillOverlapScore"]), reverse=True)
    return results[:top_k]


def rank_candidates_for_job(job: Dict[str, Any], candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not candidates:
        return []

    req_skills = normalize_skill_list(str(job.get("requiredSkills") or ""))
    if not req_skills:
        req_skills, _ = extract_skills_from_text(str(job.get("description") or ""))

    job_doc = " ".join(
        filter(
            None,
            [
                str(job.get("title") or ""),
                str(job.get("requiredSkills") or ""),
                str(job.get("description") or ""),
                str(job.get("requirements") or ""),
            ],
        )
    )
    cand_docs = [
        " ".join(
            filter(
                None,
                [
                    str(c.get("targetRole") or ""),
                    str(c.get("previousRole") or ""),
                    str(c.get("skills") or ""),
                    str(c.get("bio") or ""),
                    str(c.get("coverLetter") or ""),
                    str(c.get("resumeText") or ""),
                ],
            )
        )
        for c in candidates
    ]
    sem_sims = _compute_tfidf_similarities(job_doc, cand_docs)
    min_exp = int(job.get("minExperienceYears") or 0)

    ranked: List[Dict[str, Any]] = []
    for idx, c in enumerate(candidates):
        cand_skills = normalize_skill_list(str(c.get("skills") or ""))
        matched, missing, overlap_ratio = _skill_overlap(cand_skills, req_skills)
        sem_sim = sem_sims[idx]
        years = int(c.get("yearsExperience") or 0)
        readiness = int(c.get("readinessScore") or 65)

        skill_score = int(round(overlap_ratio * 100))
        semantic_score = int(round(sem_sim * 100))
        exp_score = 100 if min_exp <= 0 or years >= min_exp else max(40, int(round((years / max(1, min_exp)) * 100)))

        overall = int(max(25, min(99, round(0.50 * skill_score + 0.25 * semantic_score + 0.15 * exp_score + 0.10 * readiness))))
        explanation = (
            f"{len(matched)}/{len(req_skills) or len(matched)} required skills matched; "
            f"{years} yrs prior experience; Career Readiness {readiness}%."
        )
        ranked.append(
            {
                "userId": c.get("userId"),
                "applicationId": c.get("applicationId"),
                "fullName": c.get("fullName"),
                "matchScore": overall,
                "overallScore": overall,
                "skillScore": skill_score,
                "semanticScore": semantic_score,
                "experienceScore": exp_score,
                "readinessScore": readiness,
                "matchedSkills": matched,
                "missingSkills": missing,
                "explanation": explanation,
            }
        )

    ranked.sort(key=lambda r: (r["overallScore"], r["skillScore"]), reverse=True)
    for i, item in enumerate(ranked, start=1):
        item["rank"] = i
    return ranked


def analyze_skill_gap(target_role: str, raw_skills: str, explicit_targets: List[str] | None = None) -> Dict[str, Any]:
    cand_skills = normalize_skill_list(raw_skills)
    benchmark = explicit_targets if explicit_targets else get_benchmark_skills(target_role)
    matched, missing, ratio = _skill_overlap(cand_skills, benchmark)
    readiness = int(max(20, min(100, round(ratio * 100))))
    recs = (
        [f"Complete a hands-on mini-project or refresher module in {s}" for s in missing[:4]]
        if missing
        else ["You already satisfy core skill benchmarks—focus on mock interviews and applying!"]
    )
    return {
        "targetRole": target_role,
        "readinessPercent": readiness,
        "readinessEstimate": readiness,
        "matchedSkills": matched,
        "missingSkills": missing,
        "benchmarkSkills": benchmark,
        "recommendations": recs,
    }
