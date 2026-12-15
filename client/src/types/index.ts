export type UserRole =
  | 'RETURNER'
  | 'EMPLOYER'
  | 'ADMIN'
  | 'HOSPITAL_ADMIN'
  | 'DOCTOR'
  | 'RECEPTIONIST'
  | 'NURSE'
  | 'NUTRITIONIST';

export const HOSPITAL_ROLES: UserRole[] = [
  'HOSPITAL_ADMIN',
  'DOCTOR',
  'RECEPTIONIST',
  'NURSE',
  'NUTRITIONIST',
];

export const isHospitalRole = (role?: UserRole | string | null): boolean =>
  Boolean(role && HOSPITAL_ROLES.includes(role as UserRole));

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'DELETED';

export type LifeSituation =
  | 'PREGNANT'
  | 'CURRENTLY_PREGNANT'
  | 'MATERNITY_LEAVE'
  | 'CAREER_BREAK_RETURN'
  | 'CAREER_BREAK'
  | 'MATERNITY_RETURN'
  | 'NEW_MOTHER'
  | 'RECENTLY_BECAME_A_MOTHER'
  | 'CAREGIVER_BREAK'
  | 'CAREGIVER_FAMILY'
  | 'CHILDCARE_FAMILY'
  | 'PLANNING_RETURN'
  | 'RETURN_TO_WORK'
  | 'CURRENTLY_WORKING'
  | 'OTHER';

export interface User {
  id: string;
  email: string;
  phone?: string | null;
  phoneVerified?: boolean;
  role: UserRole;
  status?: AccountStatus;
  mustChangePassword?: boolean;
  profile?: Profile;
}

export type PersonalizedDashboardType =
  | 'PREGNANCY_DASHBOARD'
  | 'MATERNITY_LEAVE_DASHBOARD'
  | 'MOTHERHOOD_DASHBOARD'
  | 'FAMILY_CHILDCARE_DASHBOARD'
  | 'CAREER_COMEBACK_DASHBOARD'
  | 'RETURN_TO_WORK_DASHBOARD'
  | 'PROFESSIONAL_GROWTH_DASHBOARD'
  | 'GENERAL_PERSONALIZED_DASHBOARD'
  | 'ADMIN_COMMAND_CENTER'
  | 'HOSPITAL_PORTAL_DASHBOARD'
  | 'EMPLOYER_PORTAL_DASHBOARD';

export interface DashboardSectionConfig {
  key: string;
  code: string;
  title: string;
  description: string;
  order?: number;
  visible: boolean;
}

export interface DynamicSidebarItemConfig {
  id: string;
  label: string;
  icon: string;
  tag?: string | null;
  needCode?: string | null;
}

export interface WidgetConfig {
  widgetId: string;
  sectionKey: string;
  type: string;
  title: string;
}

export interface UserPreferencesConfig {
  location?: string | null;
  education?: string | null;
  language?: string | null;
  workPreference?: string | null;
  mainGoal?: string | null;
}

export interface PersonalizedDashboardConfig {
  userId: string;
  email: string;
  role: string;
  isOnboardingCompleted: boolean;
  dashboardType: PersonalizedDashboardType;
  dashboardTitle: string;
  dashboardSubtitle: string;
  welcomeMessage?: string;
  primarySituation: string;
  lifeSituation?: string;
  situationTitle?: string;
  situationDescription?: string;
  preferences?: UserPreferencesConfig;
  supportRequirements: string[];
  selectedNeeds?: string[];
  dashboardSections?: DashboardSectionConfig[];
  widgetConfigs?: WidgetConfig[];
  sidebarItems?: DynamicSidebarItemConfig[];
  routeIds?: string[];
  activeWidgets: string[];
  recommendedModules: Array<{ id: string; title: string; tab: string; badge: string }>;
  quickActions: Array<{ id: string; label: string; action: string }>;
  priorityActions?: Array<{ id: string; label: string; action: string }>;
  user: User;
  profile?: Profile;
}

export interface Profile {
  id: string;
  userId: string;
  fullName: string;
  phone?: string | null;
  headline?: string | null;
  bio?: string | null;
  lifeSituation?: LifeSituation | null;
  // Pregnancy specific optional fields
  pregnancyStage?: string | null;
  expectedDeliveryDate?: string | null;
  healthcareSupportPreferences?: string | null;
  hospitalPreference?: string | null;
  // Maternity leave specific optional fields
  leaveStartDate?: string | null;
  expectedReturnDate?: string | null;
  childcarePreference?: string | null;
  postpartumSupportPreferences?: string | null;
  additionalSupportRequirements?: string | null;
  // Employment & Returner specific fields
  previousRole?: string | null;
  previousCompany?: string | null;
  previousCTC?: string | null;
  previousIndustry?: string | null;
  previousEmploymentDetails?: string | null;
  yearsExperience?: number | null;
  breakStartDate?: string | null;
  breakDuration?: string | null;
  breakReason?: string | null;
  breakReasonOther?: string | null;
  isPlaced?: boolean | null;
  placementEmployer?: string | null;
  placementJobTitle?: string | null;
  placementDate?: string | null;
  placementVerified?: boolean | null;
  placementStatus?: 'PENDING' | 'VERIFIED' | null;
  skills?: string | null;
  careerGoals?: string | null;
  targetRole?: string | null;
  preferredLocation?: string | null;
  locationCountry?: string | null;
  locationState?: string | null;
  locationCity?: string | null;
  phoneCountryCode?: string | null;
  phoneNationalNumber?: string | null;
  workPreference?: 'REMOTE' | 'HYBRID' | 'ONSITE' | 'FLEXIBLE';
  availability?: string | null;
  preferredLearning?: string | null;
  education?: string | null;
  preferredLanguage?: string | null;
  privacyAccepted?: boolean;
  termsAccepted?: boolean;
  onboardingStatus?: string | null;
  onboardingCompleted?: boolean;
  readinessScore: number;
  profileVisibility: 'PUBLIC' | 'EMPLOYERS_ONLY' | 'PRIVATE';
  consentAccepted: boolean;
  uan?: string | null;
  preferredHospitalId?: string | null;
  preferredHospitalName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TicketCategory =
  | 'CHANGE_TO_MATERNITY'
  | 'CHANGE_TO_TRYING_JOB'
  | 'JOB_JOINED'
  | 'PROFILE_CORRECTION'
  | 'CHANGE_JOURNEY'
  | 'PREGNANT_TO_MATERNITY'
  | 'MATERNITY_TO_RETURN'
  | 'PERSONAL_INFO'
  | 'PROFESSIONAL_INFO'
  | 'EMPLOYMENT_DETAILS'
  | 'CONFIRM_PLACEMENT'
  | 'RESTRICTED_PROFILE_UPDATE'
  | 'OTHER';

export type TicketStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED';

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string;
  category: TicketCategory;
  currentValue?: string | null;
  requestedValue: string;
  reason: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  status: TicketStatus;
  adminNote?: string | null;
  adminResponse?: string | null;
  reviewedByAdminId?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    profile?: {
      fullName: string;
      lifeSituation?: LifeSituation | null;
      targetRole?: string | null;
      previousCompany?: string | null;
    };
  };
}

export interface JourneyAuditRecord {
  id: string;
  userId: string;
  previousJourney?: string | null;
  newJourney: string;
  adminId: string;
  adminEmail: string;
  reason: string;
  ticketId?: string | null;
  createdAt: string;
  user?: {
    id: string;
    email: string;
    profile?: {
      fullName: string;
    };
  };
}

export interface HealthcareFacility {
  id: string;
  name: string;
  facilityType: string;
  location: string;
  city: string;
  specialties: string;
  phone: string;
  emergencyPhone?: string | null;
  websiteUrl?: string | null;
  appointmentUrl?: string | null;
  distanceEstimate?: string | null;
  rating: number;
  isVerified: boolean;
  isActive: boolean;
  verificationStatus?: 'VERIFIED' | 'PENDING' | 'REJECTED';
  registrationNumber?: string | null;
  contactPersonName?: string | null;
  state?: string | null;
  registrationCertificateUrl?: string | null;
  verificationDocumentsUrl?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  adminUserId?: string | null;
  adminUsername?: string | null;
  adminName?: string | null;
  adminStatus?: string | null;
  mustChangePassword?: boolean;
  credentialStatus?: string;
  email?: string | null;
}

export interface DoctorSummary {
  id: string;
  fullName: string;
  department?: string | null;
  specialization?: string | null;
  availability?: string | null;
  licenseNumber?: string | null;
  qualifications?: string | null;
  experienceYears?: number | null;
  consultationDays?: string | null;
  consultationTimings?: string | null;
  languages?: string | null;
  photoUrl?: string | null;
  consultationFee?: string | null;
}

export interface HospitalPatientMessage {
  id: string;
  hospitalId: string;
  patientUserId: string;
  senderUserId: string;
  senderType: 'PATIENT' | 'HOSPITAL';
  senderName: string;
  messageText: string;
  replyToMessageId?: string | null;
  status: 'SENT' | 'DELIVERED' | 'READ' | 'ACKNOWLEDGED' | 'REPLIED' | string;
  deliveredAt?: string | null;
  isReadByHospital: boolean;
  isReadByPatient: boolean;
  isAcknowledged: boolean;
  acknowledgedAt?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface HospitalMessageAcknowledgement {
  id: string;
  messageId: string;
  hospitalId: string;
  patientUserId: string;
  acknowledgedByUserId: string;
  acknowledgedByName: string;
  acknowledgedAt: string;
  note?: string | null;
}

export interface HospitalMedicationPlan {
  id: string;
  hospitalId: string;
  hospitalName?: string;
  patientUserId: string;
  prescribedByStaffId?: string | null;
  prescribedByName?: string | null;
  medicationName: string;
  dosage: string;
  frequency: string;
  timingSlot: string;
  startDate: string;
  endDate?: string | null;
  instructions?: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'DISCONTINUED';
  createdAt?: string;
  updatedAt?: string;
}

export interface HospitalClinicalNote {
  id: string;
  hospitalId: string;
  hospitalName?: string;
  patientUserId: string;
  authorStaffId?: string | null;
  authorName: string;
  recordType: string;
  title: string;
  gestationalWeek?: number | null;
  summary: string;
  observations?: string | null;
  recommendations?: string | null;
  recordedDate: string;
  createdAt?: string;
}

export type PassportCategory =
  | 'PREVIOUS_EXPERIENCE'
  | 'TRANSFERABLE_SKILL'
  | 'BREAK_LEARNING'
  | 'CERTIFICATION'
  | 'PRACTICE_PROJECT'
  | 'VOLUNTEERING'
  | 'CAREER_GOAL';

export interface PassportEntry {
  id: string;
  userId: string;
  category: PassportCategory;
  title: string;
  organization?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isOngoing: boolean;
  description: string;
  skillsDemonstrated?: string | null;
  evidenceUrl?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningResource {
  id: number | string;
  title: string;
  skill: string;
  category: string;
  platform: string;
  description: string;
  resourceType?: string;
  resource_type: string;
  difficulty: string;
  resourceUrl?: string;
  resource_url: string;
  isFree?: boolean;
  is_free: boolean;
  createdAt?: string;
  created_at?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  duration: string;
  provider: string;
  isFree: boolean;
  url?: string | null;
  targetRoles?: string | null;
  tags?: string | null;
}

export interface LearningProgress {
  id: string;
  userId: string;
  courseId: string;
  course: Course;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  progressPercent: number;
  completedLessons: number;
  totalLessons: number;
  completedAt?: string | null;
  notes?: string | null;
}

export interface JobDocumentMeta {
  id: string;
  jobId?: string | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  createdAt?: string;
}

export interface CompanyJobConfigItem {
  id: string;
  companyId: string;
  configType: 'JOB_ROLE' | 'JOB_TITLE';
  name: string;
  isActive: boolean;
  source?: 'MANUAL' | 'DOCUMENT_UPLOAD' | string;
  sourceDocumentName?: string | null;
  createdAt?: string;
}

export interface Job {
  id: string;
  employerId: string;
  companyId?: string | null;
  jobRole?: string | null;
  title: string;
  companyName: string;
  companyLogo?: string | null;
  department?: string | null;
  description: string;
  descriptionFormat?: 'HTML' | 'PLAIN' | string;
  responsibilities?: string | null;
  responsibilitiesList?: string[];
  requirements?: string | null;
  requiredSkills: string;
  requiredSkillsList?: string[];
  qualificationsList?: string[];
  benefitsList?: string[];
  location: string;
  workMode: 'REMOTE' | 'HYBRID' | 'ONSITE';
  employmentType: 'RETURNERSHIP' | 'FULL_TIME' | 'PART_TIME' | 'CONTRACT';
  isReturnship: boolean;
  minExperienceYears: number;
  requiredExperience?: string | null;
  workingHours?: string | null;
  flexibleWorkingHours?: boolean;
  partTimeAvailable?: boolean;
  careerBreakFriendly?: boolean;
  maternityReturnerFriendly?: boolean;
  trainingAndRejoiningSupport?: string | null;
  numberOfOpenings?: number;
  salaryRange?: string | null;
  applicationDeadline?: string | null;
  status: 'ACTIVE' | 'PENDING_APPROVAL' | 'PAUSED' | 'CLOSED' | 'DRAFT' | 'REJECTED';
  adminRemarks?: string | null;
  document?: JobDocumentMeta | null;
  employer?: {
    id: string;
    email: string;
    profile?: {
      fullName?: string;
    };
  } | null;
  createdAt: string;
  _count?: {
    applications: number;
  };
}

export interface JobApplication {
  id: string;
  jobId: string;
  userId: string;
  job: Job;
  user?: User;
  status: 'APPLIED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'INTERVIEW_SCHEDULED' | 'SELECTED' | 'OFFERED' | 'REJECTED';
  coverLetter?: string | null;
  includePassport: boolean;
  employerNotes?: string | null;
  interviewDate?: string | null;
  interviewLink?: string | null;
  appliedAt: string;
}

export interface SupportResource {
  id: string;
  title: string;
  category: 'HEALTHCARE' | 'CHILDCARE' | 'MENTAL_WELLBEING' | 'WORK_LIFE_BALANCE' | 'ELDERCARE';
  description: string;
  providerName: string;
  location: string;
  contactInfo?: string | null;
  externalUrl?: string | null;
  isVerified: boolean;
}

export interface BudgetPlan {
  id: string;
  userId: string;
  monthYear: string;
  expectedReturnSalary: number;
  otherIncome: number;
  childcareExpense: number;
  housingExpense: number;
  transportExpense: number;
  healthcareExpense: number;
  otherExpenses: number;
  targetSavings: number;
  notes?: string | null;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string | null;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  userId: string;
  user: {
    id: string;
    role: string;
    profile?: {
      fullName: string;
      headline?: string | null;
      targetRole?: string | null;
      breakDuration?: string | null;
    };
  };
  category: 'COMEBACK_STORY' | 'ADVICE_SEEKING' | 'TECH_RETURN' | 'INTERVIEW_TIPS' | 'PEER_SUPPORT';
  title: string;
  content: string;
  likesCount: number;
  isReported: boolean;
  reportReason?: string | null;
  createdAt: string;
  comments: Array<{
    id: string;
    content: string;
    createdAt: string;
    user: {
      id: string;
      profile?: {
        fullName: string;
        headline?: string | null;
      };
    };
  }>;
}

export type GovernmentSchemeCategory =
  | 'ALL'
  | 'RESKILLING'
  | 'MATERNITY_BENEFITS'
  | 'ENTREPRENEURSHIP'
  | 'CHILDCARE'
  | 'LEGAL_RIGHTS';

export interface GovernmentScheme {
  id: string;
  name: string;
  shortName: string;
  ministry: string;
  category: 'RESKILLING' | 'MATERNITY_BENEFITS' | 'ENTREPRENEURSHIP' | 'CHILDCARE' | 'LEGAL_RIGHTS';
  level: 'CENTRAL' | 'STATE' | 'GLOBAL';
  benefitAmount: string;
  benefitType: 'Grant / Fellowship' | 'Direct Benefit Transfer' | 'Subsidized Loan' | 'Free Training & Certification' | 'Statutory Mandate';
  targetAudience: string;
  breakDurationAllowed: string;
  ageCriteria?: string;
  description: string;
  keyBenefits: string[];
  eligibilityCriteria: string[];
  requiredDocuments: string[];
  applicationSteps: string[];
  applicationInstructions?: string[];
  officialUrl: string;
  applicationUrl?: string | null;
  helplinePhone?: string;
  tags: string[];
  officialSource?: string;
  lastVerifiedDate?: string;
  isVerified?: boolean;
  isCentral?: boolean;
  applicationAvailable?: boolean;
  applicationStatus?: 'NOT_APPLIED' | 'APPLIED' | 'APPROVED' | 'REJECTED';
  appliedDate?: string;
  userNotes?: string;
}

export interface SchemeEligibilityMatch {
  scheme: GovernmentScheme;
  matchPercent: number;
  matchedReasons: string[];
  isHighMatch: boolean;
}

// Maternal Healthcare, Hospital, Diet & Medication Notification Types
export interface MaternityDoctor {
  name: string;
  designation: string;
  experience: string;
  qualification: string;
  avatar?: string;
}

export interface MaternityPackage {
  name: string;
  price: string;
  type: 'Normal Delivery' | 'Cesarean (C-Section)' | 'Comprehensive Care';
  features: string[];
}

export interface MaternityHospital {
  id: string;
  name: string;
  network: string;
  tagline: string;
  department: string;
  rating: number;
  reviewsCount: number;
  location: string;
  distance: string;
  phone: string;
  emergencyPhone: string;
  ambulanceContact: string;
  leadDoctors: MaternityDoctor[];
  facilities: string[];
  packages: MaternityPackage[];
  accreditations: string[];
  bedCapacity: string;
  nicuLevel: string;
  coverImage: string;
}

export interface DietMeal {
  time: string;
  mealType: string;
  title: string;
  menu: string[];
  nutritionalFocus: string;
  completedToday: boolean;
}

export interface PrescribedDietPlan {
  trimesterTarget: string;
  caloricTarget: string;
  proteinTarget: string;
  ironTarget: string;
  calciumTarget: string;
  hydrationTarget: string;
  hydrationLogged: number;
  meals: DietMeal[];
  restrictedFoods: string[];
  dietaryTips: string[];
}

export interface PrescribedMedication {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  scheduledTime: string;
  category: 'IRON_FOLATE' | 'CALCIUM' | 'VITAMIN' | 'OMEGA3' | 'THYROID';
  instructions: string;
  prescribedBy: string;
  startDate: string;
  endDate: string;
  isTakenToday: boolean;
  takenAt?: string;
}

export interface HealthNotification {
  id: string;
  userId: string;
  type: 'MEDICATION' | 'DIET' | 'APPOINTMENT' | 'VITALS';
  title: string;
  message: string;
  scheduledTime: string;
  medicineId?: string;
  isRead: boolean;
  isActioned: boolean;
  actionedAt?: string;
  createdAt: string;
}

export interface MaternalPatientRecord {
  userId: string;
  patientName: string;
  isEnrolled: boolean;
  enrolledAt?: string;
  gestationalWeeks: number;
  trimester: 'First Trimester' | 'Second Trimester' | 'Third Trimester';
  expectedDueDate: string;
  bloodGroup: string;
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  allergies: string;
  medicalHistory: string;
  hospitalRegistration: {
    isRegistered: boolean;
    hospitalId?: string;
    hospitalName?: string;
    hospitalUHID?: string;
    assignedDoctor?: string;
    department?: string;
    registeredAt?: string;
    nextAppointment?: {
      date: string;
      time: string;
      purpose: string;
      room: string;
    };
  };
  clinicalVitals: {
    bloodPressure: string;
    hemoglobin: string;
    fetalHeartRate: string;
    maternalWeight: string;
    weightGain: string;
    fundalHeight: string;
    glucoseScreening: string;
    ultrasoundSummary: string;
    lastChecked: string;
  };
  dietPlan: PrescribedDietPlan;
  medicationSchedule: PrescribedMedication[];
  adherenceScore: number;
  scanReports?: ClinicalScanReport[];
}

export interface BiometricMeasurement {
  parameter: string;
  value: string;
  gestationalAgeEquivalent?: string;
  percentile?: string;
  normalRange: string;
  status: 'OPTIMAL' | 'NORMAL' | 'EVALUATED' | string;
}

export interface OrganSystemCheck {
  system: string;
  status: 'NORMAL' | 'VISUALIZED_CLEAR' | string;
  findings: string;
}

export interface ClinicalScanReport {
  id: string;
  scanType: string;
  title: string;
  gestationalWeek: number;
  scanDate: string;
  hospitalId?: string;
  hospitalName: string;
  department?: string;
  radiologistName: string;
  machineModel?: string;
  indication: string;
  fetalCount?: string;
  presentation?: string;
  fetalPresentation?: string;
  placentaLocation: string;
  amnioticFluidAFI: string;
  biometrics: BiometricMeasurement[];
  organSystems?: OrganSystemCheck[];
  organSystemEvaluations?: OrganSystemCheck[];
  impression: string;
  recommendations: string[] | string;
  scanStatus: string;
  sampleImages?: string[];
}

export type SignupCategory = 'PREGNANT' | 'MATERNITY_LEAVE' | 'CAREER_BREAK';

export type CareerBreakReason =
  | 'Childcare'
  | 'Family responsibilities'
  | 'Caregiving'
  | 'Health or personal reasons'
  | 'Relocation'
  | 'Higher education'
  | 'Looking for suitable opportunities'
  | 'Other';

export const CAREER_BREAK_REASONS: CareerBreakReason[] = [
  'Childcare',
  'Family responsibilities',
  'Caregiving',
  'Health or personal reasons',
  'Relocation',
  'Higher education',
  'Looking for suitable opportunities',
  'Other',
];

export type ReferralStatus = 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED';

export interface JobReferral {
  id: string;
  referrerId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string | null;
  companyName: string;
  jobTitle: string;
  jobLocation?: string | null;
  jobDescription: string;
  referralLink?: string | null;
  additionalNotes?: string | null;
  status: ReferralStatus;
  adminRemarks?: string | null;
  reviewedByAdminId?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  referrer?: {
    id: string;
    email: string;
    role: UserRole;
    profile?: {
      fullName: string;
      isPlaced?: boolean | null;
      placementEmployer?: string | null;
      placementJobTitle?: string | null;
    };
  };
}

export interface CareerAiEmploymentItem {
  company?: string | null;
  role?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface CareerAiCandidateData {
  name?: string | null;
  email?: string | null;
  education: string[];
  total_experience?: string | null;
  employment_history: CareerAiEmploymentItem[];
  skills: string[];
  certifications: string[];
  projects: string[];
  career_break_reason?: string | null;
}

export interface CareerAiHistoricalGap {
  from?: string | null;
  to?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  gap_months: number;
  gap_years: number;
}

export interface CareerAiCurrentBreak {
  since_company?: string | null;
  since_date?: string | null;
  gap_months: number;
  gap_years: number;
}

export interface CareerAiGapAnalysis {
  number_of_gaps: number;
  historical_gaps: CareerAiHistoricalGap[];
  current_break?: CareerAiCurrentBreak | null;
  total_gap_months?: number;
  unparsed_periods_count?: number;
  data_sufficient?: boolean;
}

export interface CareerAiRecommendedSkill {
  skill: string;
  reason: string;
  priority: 'High' | 'Medium' | 'Low' | string;
}

export interface CareerAiLearningRoadmapPhase {
  phase: string;
  duration: string;
  topics: string[];
  practical_projects: string[];
}

export interface CareerAiGuidance {
  career_summary: string;
  identified_experience: string[];
  existing_skills: string[];
  missing_skills: string[];
  recommended_skills: CareerAiRecommendedSkill[];
  learning_roadmap: CareerAiLearningRoadmapPhase[];
  recommended_job_roles: string[];
  resume_improvements: string[];
  interview_preparation: string[];
  career_reentry_strategy: string[];
  final_recommendation: string;
}

export interface CareerAiReportPayload {
  schema_version?: string;
  model?: string;
  file_type?: string;
  used_ocr?: boolean;
  extracted_text_length?: number;
  candidate_data: CareerAiCandidateData;
  career_gap_analysis: CareerAiGapAnalysis;
  skill_gap_benchmark?: Record<string, any>;
  guidance: CareerAiGuidance;
  timings_ms?: Record<string, number>;
  disclaimer?: string;
}

export interface CareerAiReportRecord {
  hasReport?: boolean;
  reportId: string;
  resumeDocumentId?: string | null;
  status: string;
  modelName: string;
  schemaVersion: string;
  fileType?: string | null;
  usedOcr?: boolean;
  createdAt?: string;
  updatedAt?: string;
  report: CareerAiReportPayload | null;
  document?: any;
}


