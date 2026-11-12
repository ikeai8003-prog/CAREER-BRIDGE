from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"


def test_extract_skills_from_text():
    resp = client.post(
        "/api/v1/resume/extract-skills",
        json={"text": "Senior Engineer with 6 years experience in Java, Spring Boot, MySQL, Python, Docker, and React."},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "Java" in data["extractedSkills"]
    assert "Spring Boot" in data["extractedSkills"]
    assert "Python" in data["extractedSkills"]
    assert data["experienceYearsEstimate"] == 6


def test_parse_uploaded_txt_resume():
    resp = client.post(
        "/api/v1/resume/parse",
        files={"file": ("resume.txt", b"Meera Patel 4 years experience React TypeScript Tailwind CSS SQL", "text/plain")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "React" in data["extractedSkills"]
    assert "TypeScript" in data["extractedSkills"]
    assert data["fileName"] == "resume.txt"


def test_recommend_jobs_tfidf_and_skill_overlap():
    payload = {
        "candidateSkills": "Java, Spring Boot, MySQL, Microservices",
        "targetRole": "Senior Java Backend Engineer",
        "yearsExperience": 5,
        "workPreference": "HYBRID",
        "jobs": [
            {
                "id": "job-1",
                "title": "Java Spring Boot Engineer (Returnship)",
                "companyName": "CloudTech",
                "description": "Build scalable REST APIs and microservices using Spring Boot and MySQL.",
                "requiredSkills": "Java, Spring Boot, MySQL",
                "workMode": "HYBRID",
                "minExperienceYears": 3,
            },
            {
                "id": "job-2",
                "title": "Graphic Designer",
                "companyName": "DesignStudio",
                "description": "Create marketing visuals using Figma.",
                "requiredSkills": "Figma, UI/UX",
                "workMode": "ONSITE",
                "minExperienceYears": 1,
            },
        ],
    }
    resp = client.post("/api/v1/matching/recommend-jobs", json=payload)
    assert resp.status_code == 200
    recs = resp.json()["recommendations"]
    assert len(recs) == 2
    assert recs[0]["jobId"] == "job-1"
    assert recs[0]["matchScore"] > recs[1]["matchScore"]
    assert "Java" in recs[0]["matchedSkills"]


def test_rank_candidates_for_job():
    payload = {
        "job": {
            "id": "job-1",
            "title": "Python AI Engineer",
            "description": "Build FastAPI and Scikit-Learn NLP services.",
            "requiredSkills": "Python, FastAPI, Machine Learning",
            "minExperienceYears": 2,
        },
        "candidates": [
            {
                "userId": "u-low",
                "fullName": "Candidate Low",
                "skills": "Figma",
                "yearsExperience": 1,
                "readinessScore": 50,
            },
            {
                "userId": "u-top",
                "fullName": "Candidate Top",
                "skills": "Python, FastAPI, Machine Learning, Docker",
                "yearsExperience": 4,
                "readinessScore": 90,
            },
        ],
    }
    resp = client.post("/api/v1/matching/rank-candidates", json=payload)
    assert resp.status_code == 200
    ranked = resp.json()["rankedCandidates"]
    assert ranked[0]["userId"] == "u-top"
    assert ranked[0]["rank"] == 1
    assert ranked[0]["overallScore"] > ranked[1]["overallScore"]


def test_skill_gap_and_career_advice():
    gap_resp = client.post(
        "/api/v1/matching/skill-gap",
        json={"targetRole": "Backend Developer", "currentSkills": "Java, SQL"},
    )
    assert gap_resp.status_code == 200
    assert "Java" in gap_resp.json()["matchedSkills"]

    advice_resp = client.post(
        "/api/v1/assistant/advice",
        json={"query": "How should I prepare for returnship interviews?", "targetRole": "Java Developer"},
    )
    assert advice_resp.status_code == 200
    assert "advice" in advice_resp.json()

