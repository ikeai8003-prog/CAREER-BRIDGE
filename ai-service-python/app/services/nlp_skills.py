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
    "HR, Finance & Operations": [
        "Talent Acquisition", "HR Operations", "Employee Relations", "Payroll", "Compliance",
        "Performance Management", "Financial Modeling", "Accounting", "Budgeting", "Excel",
        "Supply Chain", "Vendor Management", "Operations Management", "SOP Design", "Risk Management",
    ],
    "Marketing, Teaching & Healthcare": [
        "Content Strategy", "SEO", "Digital Marketing", "CRM", "Copywriting",
        "Curriculum Design", "Instructional Design", "Classroom Facilitation", "Assessment Design",
        "Patient Care", "Clinical Documentation", "Healthcare Compliance", "Telehealth", "Triage",
    ],
}

ROLE_BENCHMARKS: Dict[str, List[str]] = {
    "frontend": ["React", "TypeScript", "JavaScript", "HTML", "CSS", "Tailwind CSS", "REST API", "Testing"],
    "backend": ["Java", "Spring Boot", "Python", "FastAPI", "SQL", "MySQL", "REST API", "Docker", "Microservices"],
    "fullstack": ["React", "TypeScript", "Java", "Spring Boot", "Python", "SQL", "REST API", "Docker"],
    "data": ["Python", "SQL", "Pandas", "Scikit-Learn", "Data Analysis", "Machine Learning", "Tableau"],
    "product": ["Product Management", "Agile", "Scrum", "Stakeholder Management", "Data Analysis", "JIRA"],
    "qa": ["QA", "Testing", "Selenium", "Cypress", "JUnit", "Pytest", "REST API", "SQL"],
    "hr": ["Talent Acquisition", "HR Operations", "Employee Relations", "Performance Management", "Compliance", "Communication", "Stakeholder Management"],
    "finance": ["Financial Modeling", "Accounting", "Budgeting", "Excel", "Data Analysis", "Compliance", "Communication"],
    "marketing": ["Digital Marketing", "SEO", "Content Strategy", "Copywriting", "CRM", "Data Analysis", "Communication"],
    "teaching": ["Curriculum Design", "Instructional Design", "Assessment Design", "Communication", "Mentoring", "Leadership"],
    "healthcare": ["Patient Care", "Clinical Documentation", "Healthcare Compliance", "Telehealth", "Communication", "Empathy"],
    "operations": ["Operations Management", "Project Management", "Vendor Management", "SOP Design", "Risk Management", "Excel", "Stakeholder Management"],
    "default": ["Communication", "Project Management", "Stakeholder Management", "Problem Solving", "Leadership"],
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


def infer_role_domain(target_role: str) -> str:
    role_lower = (target_role or "").lower()
    if any(k in role_lower for k in ("hr", "human resource", "talent", "recruit", "people ops")):
        return "hr"
    if any(k in role_lower for k in ("finance", "account", "audit", "tax", "fp&a", "bank")):
        return "finance"
    if any(k in role_lower for k in ("market", "brand", "seo", "content", "social", "growth")):
        return "marketing"
    if any(k in role_lower for k in ("teach", "educat", "faculty", "trainer", "curriculum", "instructional")):
        return "teaching"
    if any(k in role_lower for k in ("nurse", "doctor", "health", "clinical", "medical", "hospital", "pharma")):
        return "healthcare"
    if any(k in role_lower for k in ("operat", "supply", "logistics", "admin", "program manager", "project manager")):
        return "operations"
    if any(k in role_lower for k in ("frontend", "ui", "ux", "react", "angular")):
        return "frontend"
    if any(k in role_lower for k in ("backend", "java", "spring", "api", "python", "node")):
        return "backend"
    if any(k in role_lower for k in ("full stack", "fullstack", "software")):
        return "fullstack"
    if any(k in role_lower for k in ("data", "analytics", "ai", "ml", "machine learning")):
        return "data"
    if "product" in role_lower:
        return "product"
    if any(k in role_lower for k in ("qa", "quality", "test", "sdet")):
        return "qa"
    return "default"


def get_benchmark_skills(target_role: str) -> List[str]:
    domain = infer_role_domain(target_role)
    return ROLE_BENCHMARKS.get(domain, ROLE_BENCHMARKS["default"])

