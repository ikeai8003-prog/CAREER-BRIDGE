import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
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
} from 'lucide-react';

interface AIAssistantPageProps {
  initialTab?: 'chat' | 'gaps' | 'interview';
  onNavigateTab?: (tab: string) => void;
}

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({
  initialTab = 'chat',
  onNavigateTab,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'chat' | 'gaps' | 'interview'>(initialTab);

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
  const [providerUsed, setProviderUsed] = useState<string>('deterministic-fallback');

  // Skill gap state
  const [targetRoleInput, setTargetRoleInput] = useState(user?.profile?.targetRole || 'Frontend Developer');
  const [skillGapData, setSkillGapData] = useState<any>(null);
  const [loadingGaps, setLoadingGaps] = useState(false);

  // Interview prep state
  const [interviewQuestions, setInterviewQuestions] = useState<any[]>([]);
  const [loadingInterview, setLoadingInterview] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (messageToSend?: string) => {
    const text = messageToSend || inputMessage;
    if (!text.trim() || loading) return;

    const newMessages = [...messages, { role: 'user' as const, content: text }];
    setMessages(newMessages);
    setInputMessage('');
    setLoading(true);

    try {
      const res = await api.sendChatMessage(
        text,
        newMessages.map(m => ({ role: m.role, content: m.content }))
      );
      setMessages([...newMessages, { role: 'assistant', content: res.response }]);
      if (res.suggestions) setSuggestions(res.suggestions);
      if (res.provider) setProviderUsed(res.provider);
    } catch (err: any) {
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: 'I encountered an issue processing that query. Please try again or select one of the suggested prompts below.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleRunSkillGap = async () => {
    setLoadingGaps(true);
    try {
      const res = await api.getSkillGapAnalysis(targetRoleInput);
      setSkillGapData(res.analysis);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGaps(false);
    }
  };

  const handleLoadInterviewPrep = async () => {
    setLoadingInterview(true);
    try {
      const res = await api.getInterviewPrep();
      setInterviewQuestions(res.questions || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingInterview(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'gaps' && !skillGapData) {
      handleRunSkillGap();
    }
    if (activeTab === 'interview' && interviewQuestions.length === 0) {
      handleLoadInterviewPrep();
    }
  }, [activeTab]);

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#243B5A] text-xs font-bold mb-2 border border-[#D58AA0]/30">
            <Bot className="w-3.5 h-3.5 text-[#D58AA0]" />
            <span>AI Provider Engine Active</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D58AA0]" />
            <span className="text-[11px] font-semibold opacity-90 capitalize">
              {providerUsed.replace('-', ' ')}
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            AI Career Comeback Coach
          </h2>
          <p className="mt-1 text-xs text-[#777985] max-w-2xl">
            Strategic coaching, resume optimization, gap framing scripts, and interview prep tailored specifically for career returners.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-[#F8E8ED]/35 border border-[#E9E4E5] p-1.5 rounded-2xl text-xs font-bold">
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'chat' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#777985] hover:text-[#243B5A]'
            }`}
          >
            Conversational Coach
          </button>
          <button
            onClick={() => setActiveTab('gaps')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'gaps' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#777985] hover:text-[#243B5A]'
            }`}
          >
            Skill Gap Analyzer
          </button>
          <button
            onClick={() => setActiveTab('interview')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              activeTab === 'interview' ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]' : 'text-[#777985] hover:text-[#243B5A]'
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
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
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
              <div className="flex gap-3 items-center text-xs text-[#777985] pl-2">
                <div className="w-6 h-6 rounded-lg bg-[#F8E8ED] text-[#D58AA0] flex items-center justify-center animate-spin">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <span>Coach is formulating comeback recommendation...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="pt-3 border-t border-[#E9E4E5]">
            <div className="flex items-center gap-1.5 text-[11px] text-[#777985] font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#D58AA0]" />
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
          <div className="mt-2 text-[10px] text-slate-400 text-center flex items-center justify-center gap-1">
            <ShieldAlert className="w-3 h-3 text-slate-400" />
            <span>
              AI advice is for career guidance and preparation. Employment offers depend entirely on verified hiring team criteria.
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: Skill Gap Analyzer */}
      {activeTab === 'gaps' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-card space-y-6">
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
                placeholder="Target Role (e.g. Frontend Developer)"
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
              />
              <button
                onClick={handleRunSkillGap}
                disabled={loadingGaps}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                {loadingGaps ? 'Analyzing...' : 'Analyze'}
              </button>
            </div>
          </div>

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

              {/* Targeted Course Recommendations to close gap */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Fast-Track Modules to Close These Gaps:
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(skillGapData.recommendations || []).map((rec: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between"
                    >
                      <div>
                        <span className="text-[10px] font-bold text-brand-600 uppercase">
                          Target: {rec.skill}
                        </span>
                        <h5 className="text-xs font-bold text-slate-800 mt-0.5">{rec.courseSuggestion}</h5>
                        <span className="text-[11px] text-slate-400">Est. {rec.estimatedWeeks} weeks micro-study</span>
                      </div>
                      <BookOpen className="w-4 h-4 text-slate-400 flex-shrink-0 ml-2" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Interview Gap Simulator */}
      {activeTab === 'interview' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-card space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Career Gap Interview Simulator
            </h3>
            <p className="text-xs text-slate-500">
              Tackle the toughest resume gap questions with confidence, brevity, and forward momentum.
            </p>
          </div>

          <div className="space-y-6">
            {interviewQuestions.map((q, idx) => (
              <div
                key={idx}
                className="p-6 rounded-2xl border border-slate-200/80 bg-slate-50/60 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-extrabold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">{q.question}</h4>
                </div>

                <div className="p-4 rounded-xl bg-white border border-brand-100 text-xs text-slate-700 leading-relaxed italic">
                  <strong>Recommended Sample Response:</strong>
                  <p className="mt-1 font-medium not-italic">"{q.recommendedAnswer}"</p>
                </div>

                <div className="pt-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Coach's Strategic Pro-Tips:
                  </span>
                  <ul className="list-disc list-inside text-xs text-slate-600 space-y-0.5">
                    {(q.proTips || []).map((tip: string, tIdx: number) => (
                      <li key={tIdx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
