from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas.models import SkillExtractRequest
from app.services.nlp_skills import (
    estimate_experience_years,
    extract_skills_from_text,
    infer_seniority,
)
from app.services.resume_parser import parse_resume_bytes

router = APIRouter(prefix="/api/v1/resume", tags=["Resume & NLP"])


@router.post("/parse")
async def parse_resume(
    file: UploadFile = File(...),
    filename: str | None = Form(default=None),
):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded resume file is empty.")
    effective_name = filename or file.filename or "resume.pdf"
    return parse_resume_bytes(content, effective_name, file.content_type or "")


@router.post("/extract-skills")
async def extract_skills(req: SkillExtractRequest):
    skills, categories = extract_skills_from_text(req.text)
    years = estimate_experience_years(req.text)
    seniority = infer_seniority(years, len(skills))
    return {
        "extractedSkills": skills,
        "skillCategories": categories,
        "experienceYearsEstimate": years,
        "seniorityHint": seniority,
        "wordCount": len(req.text.split()),
        "textPreview": req.text[:400],
        "summarySuggestion": f"Extracted {len(skills)} technical/domain skills ({seniority}).",
        "modelVersion": "nlp-skill-extractor-v1",
    }

