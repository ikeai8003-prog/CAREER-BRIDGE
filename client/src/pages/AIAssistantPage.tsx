import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api, { CareerAiFormattedError, formatCareerAiError } from '../services/api';
import { CareerAiReportRecord } from '../types';
import {
  Bot,
  Send,
  Sparkles,
  Award,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  BookOpen,
  ArrowRight,
  User,
  ShieldAlert,
  Briefcase,
  Compass,
  Layers,
  Target,
} from 'lucide-react';

interface AIAssistantPageProps {
  initialTab?: 'chat' | 'gaps' | 'interview' | 'roadmap';
  onNavigateTab?: (tab: string) => void;
}

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({
  initialTab = 'chat',
  onNavigateTab,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'chat' | 'gaps' | 'interview' | 'roadmap'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Chat state
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content: `Hello ${user?.profile?.fullName?.split(' ')[0] || 'friend'}! 👋 I am your dedicated Career Comeback Coach on Career Bridge.\n\nI can help you articulate the value of your career pause, analyze skill gaps, generate a 30-60-90 day roadmap, or practice tricky interview questions. What would you like to explore today?`,
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([
    'How do I explain my career gap in an interview?',
    'Generate my 30-60-90 day comeback plan',
    'Analyze my skill gaps for returnships',
    'Help me write a compelling summary for my passport',
  ]);
  const [providerUsed, setProviderUsed] = useState<string>('groq-coach-ready');
  const [chatError, setChatError] = useState<CareerAiFormattedError | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  // Saved Career AI Report (Roadmap, Comeback Strategy, Recommended Roles, Skill Gaps)
  const [latestReportRecord, setLatestReportRecord] = useState<CareerAiReportRecord | null>(null);
  const [loadingLatestReport, setLoadingLatestReport] = useState(true);
  const [latestReportError, setLatestReportError] = useState<CareerAiFormattedError | null>(null);

  // Skill gap state
  const [targetRoleInput, setTargetRoleInput] = useState(user?.profile?.targetRole || 'Frontend Developer');
  const [skillGapData, setSkillGapData] = useState<any>(null);
  const [loadingGaps, setLoadingGaps] = useState(false);
  const [skillGapError, setSkillGapError] = useState<CareerAiFormattedError | null>(null);
  const [assessmentConfidence, setAssessmentConfidence] = useState<Record<string, string>>({});
  const [expandedRoadmapSkill, setExpandedRoadmapSkill] = useState<string | null>(null);

  // Interview prep & Adaptive 1-question Mock Interview Session state
  const [interviewQuestions, setInterviewQuestions] = useState<any[]>([]);
  const [interviewProvider, setInterviewProvider] = useState<string | null>(null);
  const [loadingInterview, setLoadingInterview] = useState(false);
  const [interviewError, setInterviewError] = useState<CareerAiFormattedError | null>(null);
  const [mockSession, setMockSession] = useState<any | null>(null);
  const [mockTurn, setMockTurn] = useState<any | null>(null);
  const [mockAnswerText, setMockAnswerText] = useState('');
  const [startingMock, setStartingMock] = useState(false);
  const [submittingMockAnswer, setSubmittingMockAnswer] = useState(false);
  const [mockEvaluation, setMockEvaluation] = useState<any | null>(null);
  const [pastMockSessions, setPastMockSessions] = useState<any[]>([]);
  const [updatingConsentId, setUpdatingConsentId] = useState<string | null>(null);
  const [interviewConsentNotice, setInterviewConsentNotice] = useState<string | null>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    const el = chatContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  };

  useEffect(() => {
    // Only scroll inside the inner chat panel when new replies arrive, never yank the page viewport on mount
    if (messages.length > 1) {
      scrollToBottom();
    }
  }, [messages.length]);

  const fetchLatestReport = async () => {
    setLoadingLatestReport(true);
    setLatestReportError(null);
    try {
      const res = await api.getLatestCareerAiReport();
      if (res?.hasReport && res?.report && res?.reportId) {
        setLatestReportRecord(res);
      } else {
        setLatestReportRecord(null);
      }
    } catch (err: any) {
      setLatestReportRecord(null);
      if (err?.status) {
        setLatestReportError(formatCareerAiError(err));
      }
    } finally {
      setLoadingLatestReport(false);
    }
  };

  useEffect(() => {
    fetchLatestReport();
  }, []);

  const handleSend = async (messageToSend?: string) => {
    const text = (messageToSend ?? inputMessage).trim();
    if (!text || loading) return;

    const historyForApi = messages
      .filter((m, idx) => !(idx === 0 && m.role === 'assistant'))
      .map((m) => ({ role: m.role, content: m.content }));
    const nextMessages = [...messages, { role: 'user' as const, content: text }];
    setMessages(nextMessages);
    if (!messageToSend) setInputMessage('');
    setChatError(null);
    setLastFailedPrompt(null);
    setLoading(true);

    try {
      const res = await api.sendGroqCoachAdvice({
        message: text,
        history: historyForApi,
      });
      setMessages([...nextMessages, { role: 'assistant', content: res.response || res.advice }]);
      if (res.suggestions?.length) setSuggestions(res.suggestions);
      if (res.provider) setProviderUsed(res.provider);
    } catch (err: any) {
      setChatError(formatCareerAiError(err));
      setLastFailedPrompt(text);
    } finally {
      setLoading(false);
    }
  };

  const handleRunSkillGap = async (withAssessment = false) => {
    if (loadingGaps) return;
    setLoadingGaps(true);
    setSkillGapError(null);
    try {
      const responses = withAssessment
        ? Object.entries(assessmentConfidence).map(([skill, confidence]) => ({ skill, confidence }))
        : undefined;
      const res = await api.getSkillGapAnalysis(targetRoleInput, responses);
      setSkillGapData(res.analysis || res);
    } catch (err: any) {
      setSkillGapError(formatCareerAiError(err));
    } finally {
      setLoadingGaps(false);
    }
  };

  const handleLearnNowForSkill = (skillName: string) => {
    try {
      sessionStorage.setItem('careerbridge_learning_skill_focus', skillName);
    } catch {
      // ignore storage errors
    }
    if (onNavigateTab) {
      onNavigateTab('learning');
    }
  };

  const handleViewSkillRoadmap = (skillName: string) => {
    setExpandedRoadmapSkill((prev) => (prev === skillName ? null : skillName));
  };

  const handleLoadInterviewSessions = async () => {
    try {
      const res = await api.listMockInterviewSessions();
      setPastMockSessions(res.sessions || []);
    } catch {
      // silent if endpoint not mocked in test
    }
  };

  const handleStartAdaptiveMockInterview = async () => {
    if (startingMock) return;
    setStartingMock(true);
    setInterviewError(null);
    setMockEvaluation(null);
    setInterviewConsentNotice(null);
    setMockAnswerText('');
    try {
      const res = await api.startMockInterviewSession({
        targetRole: targetRoleInput || user?.profile?.targetRole || 'Professional Returner',
        maxQuestions: 5,
      });
      setMockSession(res.session);
      setMockTurn(res.currentQuestion);
      await handleLoadInterviewSessions();
    } catch (err: any) {
      setInterviewError(formatCareerAiError(err));
    } finally {
      setStartingMock(false);
    }
  };

  const handleSubmitMockAnswer = async (finishNow = false) => {
    if (!mockSession?.id || submittingMockAnswer) return;
    if (!mockAnswerText.trim()) return;
    setSubmittingMockAnswer(true);
    setInterviewError(null);
    try {
      const res = await api.submitMockInterviewAnswer(mockSession.id, mockAnswerText.trim(), finishNow);
      setMockSession(res.session);
      setMockAnswerText('');
      if (res.completed) {
        setMockTurn(null);
        setMockEvaluation(res.evaluation || res.session?.evaluation || null);
      } else {
        setMockTurn(res.currentQuestion);
      }
      await handleLoadInterviewSessions();
    } catch (err: any) {
      setInterviewError(formatCareerAiError(err));
    } finally {
      setSubmittingMockAnswer(false);
    }
  };

  const handleToggleMockHrConsent = async (sessionId: string, nextConsent: boolean) => {
    setUpdatingConsentId(sessionId);
    setInterviewConsentNotice(null);
    try {
      const res = await api.updateMockInterviewConsent(sessionId, nextConsent);
      if (mockSession?.id === sessionId) {
        setMockSession(res.session);
      }
      setPastMockSessions((prev) => prev.map((s) => (s.id === sessionId ? res.session : s)));
      setInterviewConsentNotice(res.message);
    } catch (err: any) {
      setInterviewError(formatCareerAiError(err));
    } finally {
      setUpdatingConsentId(null);
    }
  };

  const handleLoadInterviewPrep = async () => {
    if (loadingInterview) return;
    setLoadingInterview(true);
    setInterviewError(null);
    try {
      const res = await api.getGroqInterviewPrep({
        targetRole: targetRoleInput || user?.profile?.targetRole || undefined,
        breakDuration: user?.profile?.breakDuration || undefined,
        breakReason: user?.profile?.breakReason || undefined,
      });
      setInterviewQuestions(res.questions || []);
      if (res.provider) setInterviewProvider(res.provider);
    } catch (err: any) {
      setInterviewError(formatCareerAiError(err));
    } finally {
      setLoadingInterview(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'gaps' && !skillGapData) {
      handleRunSkillGap();
    }
    if (activeTab === 'interview') {
      if (interviewQuestions.length === 0) {
        handleLoadInterviewPrep();
      }
      handleLoadInterviewSessions();
    }
  }, [activeTab]);

  const savedReport = latestReportRecord?.report || null;

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#243B5A] text-xs font-bold mb-2 border border-[#D58AA0]/30">
            <Bot className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>AI Provider Engine Active</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D58AA0]" />
            <span className="text-[11px] font-semibold opacity-90 capitalize">
              {providerUsed.replace('-', ' ')}
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            AI Career Comeback Coach
          </h2>
          <p className="mt-1 text-xs text-[#525666] max-w-2xl">
            Strategic coaching, resume optimization, gap framing scripts, and interview prep tailored specifically for career returners.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex flex-wrap bg-[#F8E8ED]/35 border border-[#E9E4E5] p-1.5 rounded-2xl text-xs font-bold gap-1">
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'chat' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            Conversational Coach
          </button>
          <button
            onClick={() => setActiveTab('roadmap')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'roadmap' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            Roadmap &amp; Comeback
          </button>
          <button
            onClick={() => setActiveTab('gaps')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'gaps' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            Skill Gap Analyzer
          </button>
          <button
            onClick={() => setActiveTab('interview')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'interview' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            Gap Interview Simulator
          </button>
        </div>
      </div>

      {/* TAB 1: Conversational Chat */}
      {activeTab === 'chat' && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col h-[650px]">
          {/* Chat history */}
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto space-y-4 pr-2">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#243B5A] to-[#D58AA0] text-white flex items-center justify-center flex-shrink-0 shadow-sm mt-1">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[80%] p-4 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#243B5A] text-white shadow-sm font-medium'
                      : 'bg-white border border-[#E9E4E5] text-[#292D35]'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center flex-shrink-0 shadow-sm mt-1 font-bold text-xs">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 items-center text-xs text-[#525666] pl-2">
                <div className="w-6 h-6 rounded-lg bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center animate-spin">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <span>Coach is formulating comeback recommendation...</span>
              </div>
            )}
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="pt-3 border-t border-[#E9E4E5]">
            <div className="flex items-center gap-1.5 text-[11px] text-[#525666] font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>Recommended Prompts:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(prompt)}
                  className="px-3 py-1.5 rounded-xl bg-[#F8E8ED] hover:bg-[#F8E8ED]/80 text-[#243B5A] text-[11px] font-semibold transition-colors border border-[#D58AA0]/30 text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Error Alert (No Fabricated Replies) */}
          {chatError && (
            <div
              role="alert"
              className="my-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{chatError.message}</span>
              </div>
              {chatError.retryable && lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => handleSend(lastFailedPrompt)}
                  disabled={loading}
                  className="px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-bold text-[11px] hover:bg-rose-100 self-start sm:self-center flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Input field */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="mt-4 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask anything about your return roadmap, resume bullets, or interview answers..."
              className="flex-1 px-4 py-3 rounded-2xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#D58AA0] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !inputMessage.trim()}
              className="p-3 rounded-2xl bg-[#243B5A] hover:bg-[#1B2E46] text-white shadow-md shadow-[#243B5A]/20 disabled:opacity-50 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Safe Disclaimer */}
          <div className="mt-2 text-[10px] text-[#525666] text-center flex items-center justify-center gap-1">
            <ShieldAlert className="w-3 h-3 text-[#525666]" />
            <span>
              AI advice is for career guidance and preparation. Employment offers depend entirely on verified hiring team criteria.
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: Personalized Learning Roadmap, Job Roles & Career Comeback Strategy */}
      {activeTab === 'roadmap' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#A84F70]" />
                <span>Personalized Learning Roadmap &amp; Comeback Strategy</span>
              </h3>
              <p className="text-xs text-[#525666]">
                Grounded in your saved LangGraph + Groq career analysis report.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchLatestReport}
              disabled={loadingLatestReport}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#243B5A] flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLatestReport ? 'animate-spin' : ''}`} />
              <span>{loadingLatestReport ? 'Refreshing...' : 'Refresh Report'}</span>
            </button>
          </div>

          {latestReportError && (
            <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-3">
              <span>{latestReportError.message}</span>
              {latestReportError.retryable && (
                <button
                  type="button"
                  onClick={fetchLatestReport}
                  className="px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-bold"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {loadingLatestReport ? (
            <div className="p-8 text-center text-xs text-[#525666]">Loading your personalized comeback roadmap...</div>
          ) : !savedReport ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
              <Layers className="w-8 h-8 text-[#525666] mx-auto" />
              <h4 className="text-sm font-bold text-[#243B5A]">No Career AI Report Available Yet</h4>
              <p className="text-xs text-[#525666] max-w-md mx-auto">
                Run a Full AI Career Analysis in Career Gap Passport to unlock your personalized learning roadmap, recommended roles, and comeback strategy.
              </p>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('passport')}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] inline-flex items-center gap-1.5"
                >
                  <span>Go to Career Gap Passport</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Career Summary & Strategy */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-[#F8E8ED]/35 border border-[#D58AA0]/40 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#A84F70] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Career Comeback Strategy</span>
                  </h4>
                  <p className="text-xs text-slate-800 leading-relaxed">{savedReport.guidance.career_summary}</p>
                  {savedReport.guidance.career_reentry_strategy?.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-xs text-slate-700 pt-1">
                      {savedReport.guidance.career_reentry_strategy.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  )}
                  {savedReport.guidance.final_recommendation && (
                    <p className="text-xs font-semibold text-[#243B5A] pt-2 border-t border-[#D58AA0]/30">
                      {savedReport.guidance.final_recommendation}
                    </p>
                  )}
                </div>

                {/* Recommended Job Roles */}
                <div className="p-5 rounded-2xl bg-[#E8F0F8]/60 border border-[#7696B8]/40 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4" />
                    <span>Recommended Job Roles</span>
                  </h4>
                  {savedReport.guidance.recommended_job_roles?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {savedReport.guidance.recommended_job_roles.map((role) => (
                        <span
                          key={role}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#7696B8]/40 text-xs font-bold text-[#243B5A] shadow-xs"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">No target roles listed.</p>
                  )}
                </div>
              </div>

              {/* Learning Roadmap Phases */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#A84F70]" />
                  <span>Personalized Learning Roadmap ({savedReport.guidance.learning_roadmap?.length || 0} Phases)</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(savedReport.guidance.learning_roadmap || []).map((phase, idx) => (
                    <div key={idx} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h5 className="text-sm font-bold text-[#243B5A]">{phase.phase}</h5>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-[#A84F70] whitespace-nowrap">
                          {phase.duration}
                        </span>
                      </div>
                      {phase.topics?.length > 0 && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Key Topics</span>
                          <div className="flex flex-wrap gap-1.5">
                            {phase.topics.map((topic, tIdx) => (
                              <span
                                key={tIdx}
                                className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                              >
                                {topic}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {phase.practical_projects?.length > 0 && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Practical Projects</span>
                          <ul className="list-disc list-inside text-xs text-slate-700 space-y-0.5">
                            {phase.practical_projects.map((proj, pIdx) => (
                              <li key={pIdx}>{proj}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Skill Gap Analyzer */}
      {activeTab === 'gaps' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-card space-y-6">
          {/* Saved LangGraph Skill-Gap Recommendations */}
          {savedReport && (
            <div className="p-5 rounded-2xl bg-[#F8E8ED]/35 border border-[#D58AA0]/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#243B5A] flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#A84F70]" />
                  <span>AI Resume Skill-Gap Recommendations</span>
                </h3>
                {latestReportRecord?.modelName && (
                  <span className="px-2 py-0.5 rounded-full bg-white text-[#A84F70] border border-[#D58AA0]/40 text-[10px] font-bold">
                    {latestReportRecord.modelName}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(savedReport.guidance?.recommended_skills || []).map((rec, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#243B5A]">{rec.skill}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                        {rec.priority} Priority
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{rec.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Target Role Benchmark Comparison
              </h3>
              <p className="text-xs text-slate-500">
                Comparing your Career Bridge profile skills against contemporary 2026 hiring criteria.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={targetRoleInput}
                onChange={(e) => setTargetRoleInput(e.target.value)}
                placeholder="Any Target Role (e.g. HR Manager, Financial Analyst, Frontend Developer, Nurse)"
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 min-w-[260px]"
              />
              <button
                type="button"
                onClick={() => handleRunSkillGap(false)}
                disabled={loadingGaps}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                {loadingGaps ? 'Analyzing...' : 'Analyze'}
              </button>
            </div>
          </div>

          {skillGapError && (
            <div role="alert" className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-2">
              <span>{skillGapError.message}</span>
              {skillGapError.retryable && (
                <button
                  type="button"
                  onClick={() => handleRunSkillGap(false)}
                  className="px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-bold"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {skillGapData && (
            <div className="space-y-6">
              {/* Match Score Banner */}
              <div className="p-6 rounded-2xl bg-gradient-to-r from-brand-50 to-skysoft-50 border border-brand-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-brand-600 text-white flex flex-col items-center justify-center font-extrabold text-xl shadow-md">
                    <span>{skillGapData.matchScore}%</span>
                    <span className="text-[9px] font-semibold opacity-90">MATCH</span>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      Target Role: {skillGapData.targetRole}
                    </h4>
                    <p className="text-xs text-brand-800 font-semibold mt-0.5">
                      {skillGapData.confidenceVerdict}
                    </p>
                  </div>
                </div>
              </div>

              {/* Matched vs Missing Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Matched Skills */}
                <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
                  <div className="flex items-center gap-2 mb-3 text-emerald-800 font-bold text-xs uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Skills You Already Have ({(skillGapData.matchedSkills || []).length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(skillGapData.matchedSkills || []).map((s: string, i: number) => (
                      <span
                        key={i}
                        className="px-3 py-1 rounded-lg bg-white text-emerald-700 font-bold text-xs border border-emerald-200 shadow-xs"
                      >
                        ✓ {s}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Missing Skills */}
                <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200">
                  <div className="flex items-center gap-2 mb-3 text-amber-800 font-bold text-xs uppercase tracking-wider">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span>Recommended Gaps to Close ({(skillGapData.missingSkills || []).length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(skillGapData.missingSkills || []).map((s: string, i: number) => (
                      <span
                        key={i}
                        className="px-3 py-1 rounded-lg bg-white text-amber-800 font-bold text-xs border border-amber-200 shadow-xs"
                      >
                        + {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Role Self-Assessment Questions (Dynamic Technical & Non-Technical) */}
              {Array.isArray(skillGapData.assessmentQuestions) && skillGapData.assessmentQuestions.length > 0 && (
                <div className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                      Role Competency Self-Check ({skillGapData.roleCategory || 'Role Assessment'})
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleRunSkillGap(true)}
                      className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-[11px] font-bold"
                    >
                      Re-Evaluate With Self-Check
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {skillGapData.assessmentQuestions.map((aq: any) => (
                      <div key={aq.id || aq.skill} className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-2">
                        <div className="font-semibold text-[#243B5A]">{aq.question}</div>
                        <select
                          aria-label={`Self check for ${aq.skill}`}
                          value={assessmentConfidence[aq.skill] || 'NEEDS_PRACTICE'}
                          onChange={(e) =>
                            setAssessmentConfidence((prev) => ({ ...prev, [aq.skill]: e.target.value }))
                          }
                          className="w-full p-1.5 rounded-lg border border-[#E9E4E5] text-[11px] font-semibold"
                        >
                          <option value="HIGH">Strong / Recent Experience ({aq.skill})</option>
                          <option value="MODERATE">Familiar / Needs Refresher</option>
                          <option value="NEEDS_PRACTICE">New / Priority Learning Gap</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Targeted Course Recommendations to close gap with independent Learn Now & View Roadmap */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Fast-Track Modules to Close These Gaps:
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(skillGapData.recommendations || []).map((rec: any, idx: number) => {
                    const isRoadmapOpen = expandedRoadmapSkill === rec.skill;
                    const roadmapSteps: string[] = Array.isArray(rec.roadmapSteps) && rec.roadmapSteps.length > 0
                      ? rec.roadmapSteps
                      : [
                          `Foundations & core standards for ${rec.skill}`,
                          `Hands-on practice task aligned to ${skillGapData.targetRole || targetRoleInput}`,
                          `Verified assignment & Career Gap Passport proof`,
                        ];
                    return (
                      <div
                        key={idx}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold text-brand-600 uppercase">
                              Target: {rec.skill} {rec.priority ? `• ${rec.priority}` : ''}
                            </span>
                            <h5 className="text-xs font-bold text-slate-800 mt-0.5">{rec.courseSuggestion}</h5>
                            {rec.reason && <p className="text-[11px] text-[#525666] mt-0.5">{rec.reason}</p>}
                            <span className="text-[11px] text-[#525666]">Est. {rec.estimatedWeeks || 2} weeks micro-study</span>
                          </div>
                          <BookOpen className="w-4 h-4 text-[#525666] flex-shrink-0" />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleLearnNowForSkill(rec.skill)}
                            className="px-3 py-1.5 rounded-lg bg-[#243B5A] hover:bg-[#1B2E46] text-white text-[11px] font-bold"
                          >
                            Learn Now
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewSkillRoadmap(rec.skill)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#E9E4E5] hover:border-[#A84F70] text-[#243B5A] text-[11px] font-bold"
                          >
                            {isRoadmapOpen ? 'Hide Roadmap' : 'View Roadmap'}
                          </button>
                        </div>

                        {isRoadmapOpen && (
                          <div className="p-3 rounded-xl bg-white border border-[#D58AA0]/40 space-y-1.5 text-[11px]">
                            <div className="font-bold text-[#A84F70]">Step-by-Step Roadmap: {rec.skill}</div>
                            <ul className="list-disc list-inside text-[#525666] space-y-1">
                              {roadmapSteps.map((st, sIdx) => (
                                <li key={sIdx}>{st}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Interview Gap Simulator */}
      {activeTab === 'interview' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-card space-y-6">
          <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Career Gap Interview Simulator</span>
                {interviewProvider && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold">
                    {interviewProvider}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500">
                Tackle the toughest resume gap questions with confidence, brevity, and forward momentum.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadInterviewPrep}
              disabled={loadingInterview}
              className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingInterview ? 'animate-spin' : ''}`} />
              <span>{loadingInterview ? 'Generating...' : 'Refresh Questions'}</span>
            </button>
          </div>

          {interviewError && (
            <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-3">
              <span>{interviewError.message}</span>
              {interviewError.retryable && (
                <button
                  type="button"
                  onClick={handleLoadInterviewPrep}
                  className="px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-bold"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Interactive 1-Question-at-a-Time Adaptive Mock Interview Simulator */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-serif text-sm font-bold text-[#243B5A]">
                  Interactive Adaptive Mock Interview (1 Question at a Time)
                </h4>
                <p className="text-[11px] text-[#525666]">
                  Tailored follow-up questions adapt to your responses. Private by default until you explicitly opt in to share your final evaluation with HR.
                </p>
              </div>
              <button
                type="button"
                disabled={startingMock}
                onClick={handleStartAdaptiveMockInterview}
                className="px-4 py-2 rounded-xl bg-[#A84F70] hover:bg-[#8E3F5D] text-white text-xs font-bold disabled:opacity-50"
              >
                {startingMock ? 'Starting...' : mockTurn ? 'Restart Mock Interview' : 'Start Adaptive Mock Interview'}
              </button>
            </div>

            {interviewConsentNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                {interviewConsentNotice}
              </div>
            )}

            {mockTurn && mockSession?.status === 'IN_PROGRESS' && (
              <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#243B5A] text-white text-[11px] font-bold">
                    Question {mockTurn.questionNumber} of {mockTurn.maxQuestions} • {mockTurn.questionType}
                  </span>
                  <span className="text-[11px] font-bold text-[#A84F70]">{mockTurn.focusArea}</span>
                </div>
                <div className="text-sm font-bold text-[#243B5A]">{mockTurn.question}</div>
                {mockTurn.rationale && (
                  <p className="text-[11px] text-[#525666]">Why this question: {mockTurn.rationale}</p>
                )}
                {mockTurn.coachingTip && (
                  <div className="p-2.5 rounded-xl bg-[#F8E8ED]/50 text-[#243B5A] text-[11px]">
                    <strong>Tip:</strong> {mockTurn.coachingTip}
                  </div>
                )}
                <textarea
                  rows={4}
                  value={mockAnswerText}
                  onChange={(e) => setMockAnswerText(e.target.value)}
                  placeholder="Type your interview answer here (use specific actions & outcomes)..."
                  className="w-full p-3 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {mockTurn.questionNumber > 1 && (
                    <button
                      type="button"
                      disabled={submittingMockAnswer || !mockAnswerText.trim()}
                      onClick={() => handleSubmitMockAnswer(true)}
                      className="px-3.5 py-2 rounded-xl border border-[#E9E4E5] text-[#243B5A] font-bold disabled:opacity-50"
                    >
                      Finish & Score Now
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={submittingMockAnswer || !mockAnswerText.trim()}
                    onClick={() => handleSubmitMockAnswer(false)}
                    className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold disabled:opacity-50"
                  >
                    {submittingMockAnswer ? 'Evaluating...' : 'Submit & Next Question'}
                  </button>
                </div>
              </div>
            )}

            {mockEvaluation && mockSession && (
              <div className="p-5 rounded-2xl bg-white border border-emerald-200 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E9E4E5]">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-emerald-700">Weighted Interview Evaluation</div>
                    <h5 className="font-serif text-base font-bold text-[#243B5A]">
                      {mockSession.targetRole} — Composite Score: {mockEvaluation.overallScore}%
                    </h5>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] cursor-pointer font-bold text-[#243B5A]">
                    <input
                      type="checkbox"
                      disabled={updatingConsentId === mockSession.id}
                      checked={Boolean(mockSession.shareWithHrConsent)}
                      onChange={(e) => handleToggleMockHrConsent(mockSession.id, e.target.checked)}
                    />
                    <span>Share evaluation report with HR / Employers</span>
                  </label>
                </div>

                {mockEvaluation.weightedBreakdown && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'Role Knowledge', val: mockEvaluation.weightedBreakdown.roleKnowledge },
                      { label: 'Problem Solving', val: mockEvaluation.weightedBreakdown.problemSolving },
                      { label: 'Communication', val: mockEvaluation.weightedBreakdown.communication },
                      { label: 'Gap Confidence', val: mockEvaluation.weightedBreakdown.gapConfidence },
                    ].map((m) => (
                      <div key={m.label} className="p-2.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] text-center">
                        <div className="text-[10px] font-bold text-[#525666]">{m.label}</div>
                        <div className="text-base font-extrabold text-[#243B5A]">{m.val ?? 0}%</div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[#525666] leading-relaxed">{mockEvaluation.recommendationSummary}</p>
              </div>
            )}

            {pastMockSessions.filter((s) => s.status === 'COMPLETED').length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E9E4E5] text-xs">
                <div className="font-bold text-[#243B5A]">Recent Completed Mock Sessions & HR Consent</div>
                {pastMockSessions
                  .filter((s) => s.status === 'COMPLETED')
                  .slice(0, 3)
                  .map((s) => (
                    <div key={s.id} className="p-3 rounded-xl bg-white border border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-[#243B5A]">{s.targetRole}</span>
                        <span className="text-[#525666] ml-2">Score: {s.overallScore ?? 0}%</span>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#243B5A] cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={updatingConsentId === s.id}
                          checked={Boolean(s.shareWithHrConsent)}
                          onChange={(e) => handleToggleMockHrConsent(s.id, e.target.checked)}
                        />
                        <span>{s.shareWithHrConsent ? 'Shared with HR' : 'Private (Share with HR)'}</span>
                      </label>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {loadingInterview && interviewQuestions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Generating tailored interview preparation...</div>
          ) : interviewQuestions.length === 0 && !interviewError ? (
            <div className="p-6 text-center text-xs text-slate-500 rounded-2xl bg-slate-50 border border-dashed border-slate-300">
              Click Refresh Questions to generate interview preparation tailored to your target role and background.
            </div>
          ) : (
            <div className="space-y-6">
              {interviewQuestions.map((q, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-2xl border border-slate-200/80 bg-slate-50/60 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-extrabold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{q.question}</h4>
                    </div>
                    {q.focusArea && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-[#243B5A]">
                        {q.focusArea}
                      </span>
                    )}
                  </div>

                  {(q.recommendedAnswer || q.tip) && (
                    <div className="p-4 rounded-xl bg-white border border-brand-100 text-xs text-slate-700 leading-relaxed">
                      <strong>{q.recommendedAnswer ? 'Recommended Sample Response:' : 'Coaching Guidance:'}</strong>
                      <p className="mt-1 font-medium">{q.recommendedAnswer || q.tip}</p>
                    </div>
                  )}

                  {Array.isArray(q.proTips) && q.proTips.length > 0 && (
                    <div className="pt-2">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                        Coach's Strategic Pro-Tips:
                      </span>
                      <ul className="list-disc list-inside text-xs text-slate-600 space-y-0.5">
                        {q.proTips.map((tip: string, tIdx: number) => (
                          <li key={tIdx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
