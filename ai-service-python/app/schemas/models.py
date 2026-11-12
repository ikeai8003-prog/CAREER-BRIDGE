from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant|system)$")
    content: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    history: List[ChatMessage] = Field(default_factory=list)
    profile: Optional[Dict[str, Any]] = None
    passportEntries: List[Dict[str, Any]] = Field(default_factory=list)
    userRole: Optional[str] = "RETURNER"


class ChatResponse(BaseModel):
    response: str
    provider: str
    suggestions: List[str] = Field(default_factory=list)
    disclaimer: str = (
        "AI recommendations are for guidance and preparation only. "
        "Verified employment outcomes depend on individual employer decisions."
    )


class SkillGapRequest(BaseModel):
    targetRole: str = "Frontend Developer"
    skills: str = ""
    yearsExperience: Optional[int] = 0
    passportEntries: List[Dict[str, Any]] = Field(default_factory=list)


class SkillGapResponse(BaseModel):
    targetRole: str
    readinessPercent: int
    matchedSkills: List[str]
    missingSkills: List[str]
    benchmarkSkills: List[str]
    recommendations: List[str]


class InterviewPrepRequest(BaseModel):
    targetRole: Optional[str] = "Professional"
    breakDuration: Optional[str] = "career pause"
    breakReason: Optional[str] = "caregiving responsibilities"
    skills: Optional[str] = ""


class SkillExtractRequest(BaseModel):
    text: str = Field(min_length=1)


class SkillExtractResponse(BaseModel):
    extractedSkills: List[str]
    skillCategories: Dict[str, List[str]]
    experienceYearsEstimate: Optional[int] = None
    seniorityHint: str
    wordCount: int


class ParsedResumeResponse(BaseModel):
    fileName: str
    mimeType: Optional[str] = None
    extractedTextPreview: str
    fullTextLength: int
    extractedSkills: List[str]
    skillCategories: Dict[str, List[str]]
    emails: List[str] = Field(default_factory=list)
    phones: List[str] = Field(default_factory=list)
    educationHints: List[str] = Field(default_factory=list)
    experienceYearsEstimate: Optional[int] = None
    sectionsDetected: List[str] = Field(default_factory=list)
    summarySuggestion: str


class CandidateProfileInput(BaseModel):
    userId: Optional[str] = None
    fullName: Optional[str] = None
    skills: str = ""
    targetRole: Optional[str] = None
    previousRole: Optional[str] = None
    yearsExperience: Optional[int] = 0
    preferredLocation: Optional[str] = None
    workPreference: Optional[str] = None
    bio: Optional[str] = None
    resumeText: Optional[str] = None
    readinessScore: Optional[int] = 65


class JobInput(BaseModel):
    id: str
    title: str
    companyName: Optional[str] = None
    description: str = ""
    requirements: Optional[str] = None
    requiredSkills: str = ""
    location: Optional[str] = None
    workMode: Optional[str] = None
    employmentType: Optional[str] = None
    minExperienceYears: Optional[int] = 0
    isReturnship: Optional[bool] = True


class JobRecommendationRequest(BaseModel):
    candidate: CandidateProfileInput
    jobs: List[JobInput]
    topK: int = Field(default=10, ge=1, le=50)


class JobMatchResult(BaseModel):
    jobId: str
    title: str
    companyName: Optional[str] = None
    matchScore: int
    semanticSimilarity: float
    skillOverlapScore: float
    matchedSkills: List[str]
    missingSkills: List[str]
    reasons: List[str]


class JobRecommendationResponse(BaseModel):
    recommendations: List[JobMatchResult]
    totalEvaluated: int
    model: str = "tfidf-hybrid-skill-matcher-v1"


class CandidateForRanking(BaseModel):
    applicationId: Optional[str] = None
    userId: str
    fullName: Optional[str] = None
    email: Optional[str] = None
    skills: str = ""
    targetRole: Optional[str] = None
    previousRole: Optional[str] = None
    yearsExperience: Optional[int] = 0
    preferredLocation: Optional[str] = None
    workPreference: Optional[str] = None
    readinessScore: Optional[int] = 65
    coverLetter: Optional[str] = None
    resumeText: Optional[str] = None
    passportSummary: Optional[str] = None


class CandidateRankRequest(BaseModel):
    job: JobInput
    candidates: List[CandidateForRanking]


class RankedCandidateResult(BaseModel):
    userId: str
    applicationId: Optional[str] = None
    fullName: Optional[str] = None
    rank: int
    overallScore: int
    skillScore: int
    semanticScore: int
    experienceScore: int
    matchedSkills: List[str]
    missingSkills: List[str]
    explanation: str


class CandidateRankResponse(BaseModel):
    jobId: str
    jobTitle: str
    rankedCandidates: List[RankedCandidateResult]
    totalCandidates: int
    model: str = "tfidf-candidate-ranker-v1"

