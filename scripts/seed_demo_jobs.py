"""Opt-in DEMO data: posts sample returnship jobs through the real Employer API.

These are clearly demo listings for local testing/presentations. They are never created
automatically by the application; run this script only on a demo/dev database.

Usage:  python scripts/seed_demo_jobs.py [--api http://127.0.0.1:8080]
Requires the Spring backend to be running. Safe to re-run (skips titles that already exist).
"""
import argparse
import json
import sys
import urllib.error
import urllib.request

JOBS = [
    ("Frontend Returnship Engineer (React)", "InnovateTech (Demo)", "React, TypeScript, JavaScript, HTML, CSS, REST API",
     "Bengaluru", "HYBRID", 2, "16-week paid returnship for engineers back from a career break. 1:1 mentor, flexible hours, conversion to full-time."),
    ("Data Analyst – Return to Work Program", "Insightful Analytics (Demo)", "SQL, Excel, Python, Power BI, Statistics",
     "Remote", "REMOTE", 2, "Analytics returnship with a refresher bootcamp in SQL and Power BI, then live business projects."),
    ("Java Backend Developer (Returners)", "FinServe Labs (Demo)", "Java, Spring Boot, MySQL, REST API, Git",
     "Pune", "HYBRID", 3, "Backend role for returning developers. Paid 4-week ramp-up and pairing with senior engineers."),
    ("QA / Test Engineer – Comeback Cohort", "QualityFirst (Demo)", "Manual Testing, Selenium, Test Cases, Jira, API Testing",
     "Hyderabad", "HYBRID", 1, "Testing role with structured onboarding. Ideal after a break; childcare stipend available."),
    ("HR Business Partner (Flexible Hours)", "PeopleCare (Demo)", "HR Operations, Recruitment, Employee Relations, Excel, Communication",
     "Chennai", "HYBRID", 3, "Part-time to full-time path for HR professionals returning after maternity or caregiving."),
    ("Digital Marketing Specialist – Returnship", "BrightBrand (Demo)", "SEO, Social Media, Google Analytics, Content Writing, Canva",
     "Remote", "REMOTE", 1, "Remote-first marketing returnship with weekly mentoring and a portfolio project."),
    ("UI/UX Designer – Restart Program", "PixelNest (Demo)", "Figma, User Research, Wireframing, Prototyping, Design Systems",
     "Bengaluru", "HYBRID", 2, "Design restart program: 12 weeks with design critique sessions and a real product squad."),
    ("Project Coordinator (Returners Welcome)", "BuildRight Consulting (Demo)", "Project Management, Scheduling, Stakeholder Management, Excel, Agile",
     "Mumbai", "ONSITE", 2, "Coordinator role valuing organisational skills built during caregiving. Core hours 10am–4pm."),
]


def call(api, path, method="GET", body=None, token=None):
    req = urllib.request.Request(api + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://127.0.0.1:8080")
    api = ap.parse_args().api.rstrip("/")
    try:
        token = call(api, "/api/auth/demo-login", "POST", {"role": "EMPLOYER"})["token"]
        existing = call(api, "/api/employer/jobs", token=token)
    except urllib.error.URLError as e:
        sys.exit(f"Cannot reach Spring backend at {api}: {e}")
    rows = existing.get("jobs", existing) if isinstance(existing, dict) else existing
    titles = {j.get("title") for j in (rows or []) if isinstance(j, dict)}
    created = 0
    for title, company, skills, location, mode, years, desc in JOBS:
        if title in titles:
            continue
        call(api, "/api/employer/jobs", "POST", {
            "title": title, "companyName": company, "description": desc, "requiredSkills": skills,
            "location": location, "workMode": mode, "employmentType": "RETURNERSHIP", "isReturnship": True,
            "minExperienceYears": years, "requirements": f"{years}+ years of experience before your break.",
        }, token)
        created += 1
    print(f"Demo jobs created: {created}, already present: {len(JOBS) - created}")


if __name__ == "__main__":
    main()
