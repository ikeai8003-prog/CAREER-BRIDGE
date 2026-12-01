import React from 'react';
import {
  Baby,
  HeartHandshake,
  Sparkles,
  Users,
  Compass,
  Briefcase,
  Laptop,
  HelpCircle,
  Heart,
  ShieldCheck,
  Smile,
  BookOpen,
  MessageSquare,
  Home,
  Building,
} from 'lucide-react';
import { LifeSituation } from '../types';

export interface LifeSituationOption {
  id: LifeSituation;
  title: string;
  description: string;
  icon: React.ElementType;
  accent: string;
}

export const LIFE_SITUATION_OPTIONS: LifeSituationOption[] = [
  {
    id: 'PREGNANT',
    title: 'Currently Pregnant',
    description: 'I am expecting a baby and looking for pregnancy healthcare, wellness and guidance.',
    icon: Baby,
    accent: 'text-[#A84F70] bg-[#F8E8ED]',
  },
  {
    id: 'MATERNITY_LEAVE',
    title: 'On Maternity Leave',
    description: 'I am taking maternity leave and need support with recovery, benefits, childcare and returning to work.',
    icon: HeartHandshake,
    accent: 'text-[#A84F70] bg-[#F8E8ED]',
  },
  {
    id: 'NEW_MOTHER',
    title: 'Recently Became a Mother',
    description: 'I have recently welcomed a baby and need support with postpartum wellness, baby care and adjusting to motherhood.',
    icon: Sparkles,
    accent: 'text-[#243B5A] bg-[#E8F0F8]',
  },
  {
    id: 'CAREGIVER_FAMILY',
    title: 'Taking Care of Children / Family',
    description: 'I am managing childcare or family responsibilities and looking for family support, wellness and flexible opportunities.',
    icon: Users,
    accent: 'text-[#A84F70] bg-[#F8E8ED]',
  },
  {
    id: 'CAREER_BREAK_RETURN',
    title: 'On a Career Break',
    description: 'I have taken a break from my professional career and want help rebuilding my skills and exploring career opportunities.',
    icon: Compass,
    accent: 'text-[#243B5A] bg-[#E8F0F8]',
  },
  {
    id: 'PLANNING_RETURN',
    title: 'Planning to Return to Work',
    description: 'I am preparing to restart my career and need guidance with job readiness, interviews and skill development.',
    icon: Briefcase,
    accent: 'text-[#A84F70] bg-[#F8E8ED]',
  },
  {
    id: 'CURRENTLY_WORKING',
    title: 'Currently Working',
    description: 'I am currently employed and looking for professional growth, learning opportunities and work-life balance.',
    icon: Laptop,
    accent: 'text-[#243B5A] bg-[#E8F0F8]',
  },
  {
    id: 'OTHER',
    title: 'Other',
    description: 'My current situation does not fit the options above. I would like to explore relevant support and resources.',
    icon: HelpCircle,
    accent: 'text-slate-600 bg-slate-100',
  },
];

export interface SupportRequirementOption {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  tag: string;
}

export const SUPPORT_REQUIREMENT_OPTIONS: SupportRequirementOption[] = [
  {
    id: 'HEALTHCARE_WELLNESS',
    title: 'Healthcare & Wellness',
    description: 'Access healthcare information, wellness resources, nutrition guidance and relevant appointments.',
    icon: Heart,
    tag: 'Health',
  },
  {
    id: 'PREGNANCY_MATERNITY',
    title: 'Pregnancy & Maternity Support',
    description: 'Get pregnancy guidance, maternity support, postpartum recovery information and maternity resources.',
    icon: Baby,
    tag: 'Maternal',
  },
  {
    id: 'GOV_SCHEMES_BENEFITS',
    title: 'Government Schemes & Benefits',
    description: 'Discover government schemes, financial assistance, eligibility information and application guidance.',
    icon: ShieldCheck,
    tag: 'Schemes',
  },
  {
    id: 'CHILDCARE_SUPPORT',
    title: 'Childcare Support',
    description: 'Explore childcare resources, baby care guidance, parenting support and family assistance.',
    icon: Smile,
    tag: 'Childcare',
  },
  {
    id: 'MENTAL_HEALTH',
    title: 'Mental Health Support',
    description: 'Access emotional wellness resources, stress management guidance, self-care and professional support information.',
    icon: Sparkles,
    tag: 'Wellness',
  },
  {
    id: 'CAREER_GUIDANCE',
    title: 'Career Guidance',
    description: 'Explore career planning, professional opportunities and career development.',
    icon: Compass,
    tag: 'Career',
  },
  {
    id: 'SKILL_DEVELOPMENT',
    title: 'Skill Development & Learning',
    description: 'Discover learning resources, recommended skills and courses.',
    icon: BookOpen,
    tag: 'Learning',
  },
  {
    id: 'INTERVIEW_PREP',
    title: 'Interview Preparation',
    description: 'Access interview practice, preparation guidance, sample questions and communication tips.',
    icon: MessageSquare,
    tag: 'Interviews',
  },
  {
    id: 'JOBS_RETURNSHIPS',
    title: 'Jobs & Returnships',
    description: 'Explore job opportunities, returnship programs and suitable employment options.',
    icon: Briefcase,
    tag: 'Jobs',
  },
  {
    id: 'MENTORSHIP_COMMUNITY',
    title: 'Mentorship & Community Support',
    description: 'Connect with mentors, discover communities, share experiences and explore relevant events.',
    icon: Users,
    tag: 'Community',
  },
];

export const EDUCATION_OPTIONS = [
  { id: 'BELOW_10TH', title: 'Below 10th', description: 'School education completed below the 10th standard.' },
  { id: '10TH_PASS', title: '10th Pass', description: 'Completed 10th standard (SSC / CBSE / ICSE) or equivalent.' },
  { id: '12TH_PASS', title: '12th Pass', description: 'Completed 12th standard / higher secondary education.' },
  { id: 'DIPLOMA', title: 'Diploma', description: 'Completed a polytechnic, vocational, or technical diploma.' },
  { id: 'UNDERGRADUATE', title: 'Undergraduate', description: "Completed or pursuing a bachelor's degree (BA, BSc, BCom, BTech, etc.)." },
  { id: 'POSTGRADUATE', title: 'Postgraduate', description: "Completed or pursuing a master's degree (MA, MSc, MBA, MTech, etc.)." },
  { id: 'DOCTORATE', title: 'Doctorate', description: 'Completed or pursuing a PhD or doctoral-level qualification.' },
  { id: 'OTHER', title: 'Other', description: 'Other professional certifications or alternative education.' },
];

// Only list languages with verified application-wide content support
export const LANGUAGE_OPTIONS = [
  {
    id: 'en',
    name: 'English',
    nativeName: 'English',
    description: 'Full application interface, guides, scheme summaries, and career tools in English.',
  },
];

export const WORK_PREFERENCE_OPTIONS = [
  {
    id: 'REMOTE',
    title: 'Remote',
    description: 'I prefer working from home or another location.',
    icon: Home,
  },
  {
    id: 'HYBRID',
    title: 'Hybrid',
    description: 'I prefer a combination of home and office.',
    icon: Laptop,
  },
  {
    id: 'ONSITE',
    title: 'Office',
    description: "I prefer working at the employer's workplace.",
    icon: Building,
  },
  {
    id: 'FLEXIBLE',
    title: 'Not Applicable',
    description: 'I am not currently looking for employment or do not have a preference.',
    icon: HelpCircle,
  },
];

export const INDIAN_CITY_SUGGESTIONS = [
  'Bengaluru, Karnataka',
  'Hyderabad, Telangana',
  'Mumbai, Maharashtra',
  'Pune, Maharashtra',
  'Chennai, Tamil Nadu',
  'New Delhi / NCR',
  'Kolkata, West Bengal',
  'Ahmedabad, Gujarat',
];
