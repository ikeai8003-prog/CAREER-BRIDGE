import re
from typing import Dict, List, Optional, Tuple

SKILL_TAXONOMY: Dict[str, List[str]] = {
    "Backend & Systems": [
        "Java", "Spring Boot", "Spring Security", "Hibernate", "JPA",
        "Python", "FastAPI", "Django", "Flask", "Node.js", "Express",
        "Go", "C#", ".NET", "Microservices", "REST API", "GraphQL",
        "Kafka", "RabbitMQ", "Redis",
    ],
    "Frontend & UI": [
        "React", "TypeScript", "JavaScript", "Next.js", "HTML", "CSS",
        "Tailwind CSS", "Redux", "Vite", "Angular", "Vue", "Figma", "UI/UX",
    ],
    "Data & AI/ML": [
        "SQL", "MySQL", "PostgreSQL", "MongoDB", "Pandas", "NumPy",
        "Scikit-Learn", "Machine Learning", "NLP", "PyTorch", "TensorFlow",
        "Data Analysis", "Power BI", "Tableau", "Spark", "ETL", "LLM",
    ],
    "Cloud & DevOps": [
        "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform",
        "CI/CD", "GitHub Actions", "Jenkins", "Linux", "Prometheus", "Grafana",
    ],
    "Product, QA & Leadership": [
        "Product Management", "Agile", "Scrum", "JIRA", "Project Management",
        "QA", "Testing", "JUnit", "Pytest", "Selenium", "Cypress",
        "Communication", "Leadership", "Stakeholder Management", "Mentoring",
    ],
}

ROLE_BENCHMARKS: Dict[str, List[str]] = {
    "frontend": ["React", "TypeScript", "JavaScript", "HTML", "CSS", "Tailwind CSS", "REST API", "Testing"],
    "backend": ["Java", "Spring Boot", "Python", "FastAPI", "SQL", "MySQL", "REST API", "Docker", "Microservices"],
    "fullstack": ["React", "TypeScript", "Java", "Spring Boot", "Python", "SQL", "REST API", "Docker"],
    "data": ["Python", "SQL", "Pandas", "Scikit-Learn", "Data Analysis", "Machine Learning", "Tableau"],
    "product": ["Product Management", "Agile", "Scrum", "Stakeholder Management", "Data Analysis", "JIRA"],
    "qa": ["QA", "Testing", "Selenium", "Cypress", "JUnit", "Pytest", "REST API", "SQL"],
    "default": ["Communication", "Agile", "SQL", "REST API", "Project Management", "Git"],
}


def normalize_skill_list(raw: str) -> List[str]:
    if not raw:
        return []
    seen = {}
    for item in re.split(r"[,;\n]+", raw):
        cleaned = item.strip()
        if cleaned and cleaned.lower() not in seen:
            seen[cleaned.lower()] = cleaned
    return list(seen.values())


def extract_skills_from_text(text: str) -> Tuple[List[str], Dict[str, List[str]]]:
    if not text:
        return [], {}
    lowered = text.lower()
    extracted: List[str] = []
    categorized: Dict[str, List[str]] = {}

    for category, keywords in SKILL_TAXONOMY.items():
        matched_in_cat: List[str] = []
        for skill in keywords:
            escaped = re.escape(skill.lower())
            # Word boundary match where appropriate, fallback to substring for multi-char symbols like C#/.NET
            if re.match(r"^[a-z0-9\s]+$", skill.lower()):
                pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
                found = bool(re.search(pattern, lowered))
            else:
                found = skill.lower() in lowered
            if found:
                extracted.append(skill)
                matched_in_cat.append(skill)
        if matched_in_cat:
            categorized[category] = matched_in_cat

    return extracted, categorized


def estimate_experience_years(text: str) -> Optional[int]:
    if not text:
        return None
    matches = re.findall(r"(\d{1,2})\+?\s*(?:years|yrs)\s*(?:of\s+)?(?:experience|exp)?", text.lower())
    nums = [int(m) for m in matches if 0 < int(m) <= 40]
    if nums:
        return max(nums)
    year_tokens = [int(y) for y in re.findall(r"\b(199\d|20[0-2]\d)\b", text)]
    if len(year_tokens) >= 2:
        span = max(year_tokens) - min(year_tokens)
        return max(1, min(span, 30))
    return None


def infer_seniority(years: Optional[int], skill_count: int) -> str:
    if (years is not None and years >= 7) or skill_count >= 12:
        return "Senior / Lead Returner"
    if (years is not None and years >= 3) or skill_count >= 6:
        return "Mid-Level Specialist Returner"
    return "Associate / Upskilling Returner"


def get_benchmark_skills(target_role: str) -> List[str]:
    role_lower = (target_role or "").lower()
    for key, skills in ROLE_BENCHMARKS.items():
        if key != "default" and key in role_lower:
            return skills
    if "ai" in role_lower or "ml" in role_lower or "machine learning" in role_lower:
        return ROLE_BENCHMARKS["data"]
    if "java" in role_lower or "spring" in role_lower:
        return ROLE_BENCHMARKS["backend"]
    if "full stack" in role_lower or "software" in role_lower:
        return ROLE_BENCHMARKS["fullstack"]
    return ROLE_BENCHMARKS["default"]

