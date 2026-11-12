import { config } from '../config.js';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface AssistantContext {
  profile?: any;
  passportEntries?: any[];
  userRole?: string;
}

export class AIService {
  private static geminiKey = config.geminiApiKey;
  private static openaiKey = config.openaiApiKey;

  public static async chat(
    message: string,
    history: ChatMessage[] = [],
    context?: AssistantContext
  ): Promise<{ response: string; provider: 'gemini' | 'openai' | 'deterministic-fallback'; suggestions?: string[] }> {
    // 1. Try Gemini if configured
    if (this.geminiKey) {
      try {
        const result = await this.callGemini(message, history, context);
        if (result) return { response: result, provider: 'gemini' };
      } catch (err) {
        console.warn('Gemini API call failed, falling back to deterministic engine:', err);
      }
    }

    // 2. Try OpenAI if configured
    if (this.openaiKey) {
      try {
        const result = await this.callOpenAI(message, history, context);
        if (result) return { response: result, provider: 'openai' };
      } catch (err) {
        console.warn('OpenAI API call failed, falling back to deterministic engine:', err);
      }
    }

    // 3. Fallback to smart deterministic AI engine
    const deterministic = this.generateDeterministicChatResponse(message, context);
    return {
      response: deterministic.text,
      provider: 'deterministic-fallback',
      suggestions: deterministic.suggestions,
    };
  }

  private static async callGemini(message: string, history: ChatMessage[], context?: AssistantContext): Promise<string | null> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.geminiKey}`;
    const systemPrompt = `You are CareerBridge AI, a compassionate, encouraging, and highly strategic career coach dedicated to helping women return to work after career breaks (maternity, caregiving, health, or personal transitions).
Focus on:
1. Validating life experience and framing career breaks as periods of growth, resilience, and valuable transferable skills.
2. Concrete 30-60-90 day returnship preparation, upskilling roadmaps, and resume phrasing.
3. Interview answers addressing the career gap with confidence and transparency.
User context: ${JSON.stringify(context?.profile || {})}.`;

    const contents = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      ...history.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
    });

    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data: any = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  }

  private static async callOpenAI(message: string, history: ChatMessage[], context?: AssistantContext): Promise<string | null> {
    const systemPrompt = `You are CareerBridge AI, an expert career comeback coach for women re-entering the workforce. User context: ${JSON.stringify(context?.profile || {})}.`;
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: message },
    ];

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.openaiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        temperature: 0.7,
      }),
    });

    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data: any = await res.json();
    return data.choices?.[0]?.message?.content || null;
  }

  // Smart Deterministic Assistant fallback
  private static generateDeterministicChatResponse(
    message: string,
    context?: AssistantContext
  ): { text: string; suggestions: string[] } {
    const msg = message.toLowerCase();
    const profile = context?.profile || {};
    const name = profile.fullName ? profile.fullName.split(' ')[0] : 'friend';
    const targetRole = profile.targetRole || profile.previousRole || 'your target role';
    const breakDuration = profile.breakDuration || 'your career pause';
    const breakReason = profile.breakReason || 'caregiving and family responsibilities';
    const skills = profile.skills ? profile.skills.split(',').map((s: string) => s.trim()) : ['Leadership', 'Problem Solving'];

    if (msg.includes('interview') || msg.includes('explain my gap') || msg.includes('gap question')) {
      return {
        text: `Here is a proven 3-part framework to confidently answer the "Can you explain the gap on your resume?" question for **${targetRole}**:

1. **Own it succinctly (10-15 seconds):**
   *"Between 2021 and 2024, I took intentional time off to focus on ${breakReason}. It was an important chapter where I honed deep multitasking, resilience, and stakeholder empathy."*

2. **Highlight proactive refresh (15-20 seconds):**
   *"Over the past few months, I have actively prepared for my return by completing modern refreshers in ${skills.slice(0, 3).join(', ')}, building hands-on projects, and updating my knowledge of modern workflows."*

3. **Pivot immediately to the future and enthusiasm (10 seconds):**
   *"My family setup is now fully established, and I am energized to bring my ${profile.yearsExperience || 'several'} years of foundational experience combined with renewed vigor to this role."*

💡 *Tip: Keep the explanation under 45 seconds and steer right back to how you solve their problems today.*`,
        suggestions: [
          'Generate a personalized 30-day comeback plan',
          'Review my transferable skills vs target jobs',
          'Help me polish my Career Gap Passport summary',
        ],
      };
    }

    if (msg.includes('plan') || msg.includes('roadmap') || msg.includes('30-60-90') || msg.includes('comeback')) {
      return {
        text: `### 🎯 Your Personalized Career Comeback Roadmap for **${targetRole}**

**Phase 1: Days 1–30 — Foundation & Confidence Building**
- **Audit & Reframe:** Complete your **Career Gap Passport** detailing transferable strengths from ${breakDuration}.
- **Core Refresher:** Take a high-yield refresher course in ${skills[0] || 'Modern Tooling'}.
- **Community Touchpoint:** Join the Career Bridge Returner Circle to connect with peers facing the same journey.

**Phase 2: Days 31–60 — Proof of Work & Returnship Targeting**
- **Mini Portfolio Project:** Build or document 1 applied case study reflecting current 2026 industry standards.
- **Returnship Applications:** Target 5 verified returnship programs (they explicitly value career pauses!).
- **Informational Coffee Chats:** Connect with 2 mentors on Career Bridge who successfully navigated a comeback.

**Phase 3: Days 61–90 — Interview Execution & Offer Negotiation**
- **Mock Interviews:** Practice the career gap pivot and behavioral storytelling.
- **Flexible Arrangement Alignment:** Clearly define your hybrid/remote boundary requirements.
- **Onboarding Readiness:** Arrange childcare transition buffers 2 weeks prior to official start date.`,
        suggestions: [
          'What returnships are open now?',
          'How do I budget for childcare during my first month?',
          'Help me optimize my LinkedIn headline',
        ],
      };
    }

    if (msg.includes('resume') || msg.includes('summary') || msg.includes('headline')) {
      return {
        text: `### ✨ Recommended Professional Profile Summary for ${name}

> *"Results-driven **${targetRole}** with **${profile.yearsExperience || '5+'} years** of experience driving operational and technical excellence. Following an intentional career break dedicated to ${breakReason}, I have completed modern upskilling in **${skills.join(', ')}**. Equipped with proven adaptability, crisis management, and cross-functional leadership, I am eager to contribute immediately in a high-impact returnship or full-time position."*

**Key Optimization Notes:**
- Avoid apologizing for the break. Frame it as "intentional transition".
- Lead with your strong track record before mentioning the break.
- Group your technical and transferable competencies under a highlighted "Core Strengths" banner.`,
        suggestions: [
          'Analyze my skill gaps for tech returnships',
          'Tell me about childcare tax credits',
          'Practice a mock interview question',
        ],
      };
    }

    if (msg.includes('childcare') || msg.includes('family') || msg.includes('balance') || msg.includes('health')) {
      return {
        text: `Returning to work while managing family logistics is a dual journey. Here is a practical checklist:

1. **Staggered Childcare Ramp-up:** If possible, start nursery/daycare or nanny care 10–14 days *before* your first day at work. This lets your child adapt while you test your daily routine stress-free.
2. **The "Backup Care" Safety Net:** Identify a local neighbor, relative, or drop-in childcare service for inevitable school sick days.
3. **Transparent Boundaries:** During negotiations, prioritize companies offering flexible core hours (e.g., 10 AM – 3 PM) and clear asynchronous workflows.
4. **Emotional Check-in:** Mild guilt or separation anxiety is completely normal. Remember: modeling professional fulfillment is a powerful positive example for your children.`,
        suggestions: [
          'View Childcare & Support Resources directory',
          'Calculate my net salary after childcare expenses',
          'Browse flexible and remote returnships',
        ],
      };
    }

    // Default friendly coach response
    return {
      text: `Hello ${name}! 👋 I am your dedicated Career Comeback Coach on Career Bridge. 

I'm here to ensure your journey back to **${targetRole}** is empowering, structured, and strategic. Your ${breakDuration} break is part of your story of resilience and adaptability—not a handicap.

**How can I assist you right now?**
- 📊 **Skill Gap Analysis:** Compare your existing skills with 2026 hiring standards.
- 🗺️ **30-60-90 Day Action Plan:** Step-by-step roadmap to your return.
- 📝 **Resume & Passport Booster:** Turn caregiving strengths into executive-ready achievements.
- 🎙️ **Gap Interview Simulator:** Practice answering questions about your career break with total confidence.`,
      suggestions: [
        'How do I explain my career break in an interview?',
        'Generate my 30-60-90 day comeback plan',
        'Analyze my skill gaps for returnships',
        'Help me write a compelling summary for my passport',
      ],
    };
  }

  public static analyzeSkillGaps(profile: any, targetRole: string) {
    const existingSkills = (profile?.skills || '')
      .split(',')
      .map((s: string) => s.trim().toLowerCase())
      .filter(Boolean);

    // Common standard skill requirements for roles
    const benchmarkSkills: Record<string, string[]> = {
      'frontend developer': ['React', 'TypeScript', 'Tailwind CSS', 'Next.js', 'REST APIs', 'Git', 'Testing'],
      'full stack developer': ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker', 'REST APIs', 'System Design'],
      'product manager': ['Product Strategy', 'Agile / Scrum', 'User Research', 'Data Analytics', 'Roadmapping', 'Cross-functional Leadership'],
      'qa engineer': ['Automated Testing', 'Selenium / Playwright', 'API Testing', 'Jest / Vitest', 'CI/CD', 'Bug Tracking'],
      'data analyst': ['SQL', 'Python', 'Power BI / Tableau', 'Data Modeling', 'Statistical Analysis', 'Excel Advanced'],
      'project manager': ['Agile / Scrum', 'Jira / Confluence', 'Risk Management', 'Stakeholder Communication', 'Budgeting'],
    };

    const targetKey = Object.keys(benchmarkSkills).find(k => targetRole.toLowerCase().includes(k)) || 'frontend developer';
    const benchmark = benchmarkSkills[targetKey];

    const matched: string[] = [];
    const missing: string[] = [];

    benchmark.forEach(skill => {
      if (existingSkills.some((s: string) => s.includes(skill.toLowerCase()) || skill.toLowerCase().includes(s))) {
        matched.push(skill);
      } else {
        missing.push(skill);
      }
    });

    const matchScore = Math.round((matched.length / benchmark.length) * 100);

    return {
      targetRole,
      matchScore,
      matchedSkills: matched,
      missingSkills: missing,
      recommendations: missing.map(skill => ({
        skill,
        courseSuggestion: `Mastering ${skill} for Modern Teams (Career Bridge Academy)`,
        estimatedWeeks: 2,
      })),
      confidenceVerdict: matchScore >= 70 
        ? 'High Readiness: You are ready for competitive returnships and mid-level roles.' 
        : matchScore >= 40 
        ? 'Moderate Readiness: 2-4 weeks of targeted upskilling will close all key gaps.' 
        : 'Foundational Stage: Start with our fast-track returner refresher bootcamp.',
    };
  }
}
