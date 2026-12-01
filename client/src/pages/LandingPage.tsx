import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Sparkles,
  Compass,
  Bot,
  Briefcase,
  BookOpen,
  HeartHandshake,
  PiggyBank,
  Users,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Star,
  Award,
  Landmark,
  Shield,
  Lock,
  Check,
  TrendingUp,
  Cpu,
  Layers,
  Heart,
  ChevronRight,
} from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
  onExploreFeature: (tab: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  onExploreFeature,
}) => {
  const { demoLogin, user } = useAuth();

  return (
    <div className="w-full min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 relative z-10">
          <div className="text-center max-w-3xl mx-auto">
            {/* Pill badge with live verification */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F8E8ED] border border-[#D58AA0]/40 text-[#243B5A] text-xs font-bold mb-6 shadow-sm">
              <Sparkles className="w-4 h-4 text-[#A84F70]" />
              <span>AI-Powered Return-to-Work Ecosystem</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#D58AA0]" />
              <span className="flex items-center gap-1 text-emerald-800 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Verified & Secure Platform
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#243B5A] leading-[1.15]">
              Career Break to <br />
              <span className="bg-gradient-to-r from-[#243B5A] via-[#A84F70] to-[#D58AA0] bg-clip-text text-transparent">
                Career Comeback
              </span>
            </h1>

            <p className="mt-6 text-lg sm:text-xl text-[#525666] font-medium leading-relaxed">
              Empowering women returning after childcare, maternity, or caregiving pauses.
              Connect your professional identity, upskilling, returnships, maternal healthcare,
              and community in <strong className="text-[#243B5A] font-semibold">one unified ecosystem</strong>.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={onGetStarted}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-base shadow-xl shadow-[#243B5A]/25 transition-all transform hover:-translate-y-1 flex items-center justify-center gap-2"
              >
                <span>{user ? 'Enter Your Dashboard' : 'Start Your Comeback Today'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                onClick={() => demoLogin('RETURNER')}
                className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white border border-[#E9E4E5] text-[#243B5A] font-bold text-base shadow-sm hover:bg-[#F8E8ED]/30 hover:border-[#D58AA0]/50 transition-all flex items-center justify-center gap-2"
              >
                <span>1-Click Returner Demo</span>
                <span className="text-xs bg-[#F8E8ED] text-[#A84F70] px-2 py-0.5 rounded-md font-semibold">Demo Account</span>
              </button>
            </div>

            {/* Micro-trust indicators */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-[#525666] font-medium">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>One Identity, One Timeline</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Zero-Stigma Career Gap Passport</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Enterprise Privacy & Encryption</span>
              </div>
            </div>
          </div>

          {/* Stats Metrics Bar */}
          <div className="mt-14 max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4 p-5 rounded-3xl bg-white/90 backdrop-blur-xl border border-[#E9E4E5] shadow-soft">
            <div className="text-center p-3 border-r border-[#E9E4E5] last:border-none">
              <div className="text-2xl sm:text-3xl font-black text-[#243B5A]">92%</div>
              <div className="text-xs font-semibold text-[#525666] mt-0.5">Returnship Conversion</div>
            </div>
            <div className="text-center p-3 border-r border-[#E9E4E5] last:border-none">
              <div className="text-2xl sm:text-3xl font-black text-[#A84F70]">100%</div>
              <div className="text-xs font-semibold text-[#525666] mt-0.5">Zero-Stigma Reframing</div>
            </div>
            <div className="text-center p-3 border-r border-[#E9E4E5] last:border-none">
              <div className="text-2xl sm:text-3xl font-black text-emerald-600">₹55K/mo</div>
              <div className="text-xs font-semibold text-[#525666] mt-0.5">Govt Grants & Aid</div>
            </div>
            <div className="text-center p-3">
              <div className="text-2xl sm:text-3xl font-black text-[#46617E]">500+</div>
              <div className="text-xs font-semibold text-[#525666] mt-0.5">Inclusive Employers</div>
            </div>
          </div>

          {/* Core Feature Pillars */}
          <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature 1: Career Gap Passport */}
            <div
              onClick={() => onExploreFeature('passport')}
              className="p-7 rounded-3xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] shadow-card hover:shadow-xl transition-all cursor-pointer group hover:-translate-y-1 relative"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#D58AA0] text-white flex items-center justify-center mb-4 shadow-md shadow-[#243B5A]/15 group-hover:scale-110 transition-transform">
                <Compass className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">Career Gap Passport™</h3>
                <span className="text-[10px] bg-[#F8E8ED] text-[#A84F70] font-bold px-2 py-0.5 rounded-full">Hero Feature</span>
              </div>
              <p className="text-sm text-[#525666] mb-4 leading-relaxed">
                Transform employment pauses from an apology into evidence of transferable resilience, certifications, project practice, and leadership.
              </p>
              <span className="text-xs font-bold text-[#243B5A] group-hover:text-[#A84F70] flex items-center gap-1 group-hover:gap-2 transition-all">
                Explore Passport Builder <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* Feature 2: AI Career Coach */}
            <div
              onClick={() => onExploreFeature('ai')}
              className="p-7 rounded-3xl bg-white border border-[#E9E4E5] hover:border-[#7696B8] shadow-card hover:shadow-xl transition-all cursor-pointer group hover:-translate-y-1"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#7696B8] text-white flex items-center justify-center mb-4 shadow-md shadow-[#243B5A]/15 group-hover:scale-110 transition-transform">
                <Bot className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] mb-1">AI Career Coach</h3>
              <p className="text-sm text-[#525666] mb-4 leading-relaxed">
                Get tailored 30-60-90 day comeback action plans, skill-gap analysis, resume reframing, and interview answers with deterministic fallback.
              </p>
              <span className="text-xs font-bold text-[#243B5A] group-hover:text-[#46617E] flex items-center gap-1 group-hover:gap-2 transition-all">
                Try AI Coaching <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* Feature 3: Returnships Marketplace */}
            <div
              onClick={() => onExploreFeature('jobs')}
              className="p-7 rounded-3xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] shadow-card hover:shadow-xl transition-all cursor-pointer group hover:-translate-y-1"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#A84F70] to-[#D58AA0] text-white flex items-center justify-center mb-4 shadow-md shadow-[#A84F70]/15 group-hover:scale-110 transition-transform">
                <Briefcase className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] mb-1">Returnships Marketplace</h3>
              <p className="text-sm text-[#525666] mb-4 leading-relaxed">
                Apply to vetted programs offering 1-on-1 mentorship, flexible core hours, childcare stipends, and pathways to permanent positions.
              </p>
              <span className="text-xs font-bold text-[#A84F70] group-hover:text-[#243B5A] flex items-center gap-1 group-hover:gap-2 transition-all">
                Browse Returnships <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Connected Ecosystem Grid */}
      <section id="about" className="py-16 bg-[#F8E8ED]/20 border-y border-[#E9E4E5]">
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[#A84F70]">All In One Place</span>
            <h2 className="font-serif text-3xl font-bold text-[#243B5A] mt-2">
              The Complete Comeback Infrastructure
            </h2>
            <p className="text-sm text-[#525666] mt-2">
              Career re-entry isn't just about sending resumes—it involves family balance, upskilling, and community strength.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
            <div
              onClick={() => onExploreFeature('learning')}
              className="p-5 rounded-2xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] transition-all cursor-pointer group hover:-translate-y-0.5 shadow-soft"
            >
              <BookOpen className="w-7 h-7 text-[#243B5A] mb-3 group-hover:scale-110 transition-transform" />
              <h4 className="font-serif font-bold text-[#243B5A] text-base mb-1">Skills & Learning</h4>
              <p className="text-xs text-[#525666] leading-relaxed">
                Fast-track micro-courses targeting exact skill gaps in modern tech, React, and leadership.
              </p>
            </div>

            <div
              onClick={() => onExploreFeature('schemes')}
              className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 hover:border-emerald-400 transition-all cursor-pointer group hover:-translate-y-0.5 relative overflow-hidden shadow-soft"
            >
              <div className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-800">
                Grants & Aid
              </div>
              <Landmark className="w-7 h-7 text-emerald-600 mb-3 group-hover:scale-110 transition-transform" />
              <h4 className="font-serif font-bold text-[#243B5A] text-base mb-1">Government Schemes</h4>
              <p className="text-xs text-[#525666] leading-relaxed">
                Central & global fellowships up to ₹55,000/mo, PMMVY maternity DBT, and Palna crèches.
              </p>
            </div>

            <div
              onClick={() => onExploreFeature('resources')}
              className="p-5 rounded-2xl bg-[#F8E8ED]/60 border border-[#D58AA0]/40 hover:border-[#D58AA0] transition-all cursor-pointer group hover:-translate-y-0.5 relative shadow-soft"
            >
              <div className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#A84F70] text-white">
                Scans & Health
              </div>
              <HeartHandshake className="w-7 h-7 text-[#A84F70] mb-3 group-hover:scale-110 transition-transform" />
              <h4 className="font-serif font-bold text-[#243B5A] text-base mb-1">Healthcare & Family</h4>
              <p className="text-xs text-[#525666] leading-relaxed">
                Clinical ultrasound report uploader, medication schedules, and accredited hospitals.
              </p>
            </div>

            <div
              onClick={() => onExploreFeature('finance')}
              className="p-5 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/40 hover:border-[#7696B8] transition-all cursor-pointer group hover:-translate-y-0.5 shadow-soft"
            >
              <PiggyBank className="w-7 h-7 text-[#243B5A] mb-3 group-hover:scale-110 transition-transform" />
              <h4 className="font-serif font-bold text-[#243B5A] text-base mb-1">Financial Planning</h4>
              <p className="text-xs text-[#525666] leading-relaxed">
                Childcare vs return salary calculator, savings reserve milestones, and monthly budgeters.
              </p>
            </div>

            <div
              onClick={() => onExploreFeature('community')}
              className="p-5 rounded-2xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] transition-all cursor-pointer group hover:-translate-y-0.5 shadow-soft"
            >
              <Users className="w-7 h-7 text-[#A84F70] mb-3 group-hover:scale-110 transition-transform" />
              <h4 className="font-serif font-bold text-[#243B5A] text-base mb-1">Community & Mentors</h4>
              <p className="text-xs text-[#525666] leading-relaxed">
                Real comeback stories, peer encouragement circles, and advice from women who returned.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security, Privacy & Empathetic Tech Section */}
      <section className="py-14 bg-[#243B5A] text-white">
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="max-w-xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D58AA0] font-mono">
                Trusted & Secure Infrastructure
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-white">
                Privacy-First Design & Empathetic AI
              </h3>
              <p className="text-[#E8F0F8]/80 text-sm mt-2 leading-relaxed">
                Career Bridge combines enterprise data security, granular profile visibility controls, protected document storage, and positive returnship matching to safeguard every woman's journey.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full lg:w-auto">
              <div className="p-4 rounded-2xl bg-[#1B2E46] border border-[#3D5E82] text-center">
                <ShieldCheck className="w-6 h-6 text-emerald-400 mx-auto mb-1.5" />
                <div className="text-xs font-bold text-white">Data Privacy</div>
                <div className="text-[10px] text-slate-300 mt-0.5">Encrypted & Protected</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#1B2E46] border border-[#3D5E82] text-center">
                <Lock className="w-6 h-6 text-[#A84F70] mx-auto mb-1.5" />
                <div className="text-xs font-bold text-white">Secure Vault</div>
                <div className="text-[10px] text-slate-300 mt-0.5">Scans & Documents</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#1B2E46] border border-[#3D5E82] text-center">
                <Cpu className="w-6 h-6 text-[#46617E] mx-auto mb-1.5" />
                <div className="text-xs font-bold text-white">Comeback Coach</div>
                <div className="text-[10px] text-slate-300 mt-0.5">Tailored 30-60-90 Days</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#1B2E46] border border-[#3D5E82] text-center">
                <Layers className="w-6 h-6 text-[#E8F0F8] mx-auto mb-1.5" />
                <div className="text-xs font-bold text-white">Modern Platform</div>
                <div className="text-[10px] text-slate-300 mt-0.5">Responsive & Fast</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Persona Evaluator Showcase */}
      <section className="py-16">
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="text-xs font-bold text-[#A84F70] uppercase tracking-wider">
              1-Click Interactive Evaluation
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] mt-1">
              Experience Every Perspective
            </h3>
            <p className="text-xs sm:text-sm text-[#525666] mt-1">
              Switch roles seamlessly without typing passwords.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Persona 1: Priya */}
            <div className="p-6 rounded-3xl bg-white border border-[#D58AA0]/40 shadow-card hover:shadow-lg transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#D58AA0] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    P
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-bold text-[#243B5A]">Priya Sharma</h4>
                    <span className="text-[11px] font-semibold text-[#A84F70]">Career Returner Role</span>
                  </div>
                </div>
                <p className="text-xs text-[#525666] leading-relaxed">
                  Software engineer returning after a 3-year parenting break. Explore her Career Gap Passport, tailored AI coaching, and returnship applications.
                </p>
              </div>

              <button
                onClick={() => demoLogin('RETURNER')}
                className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <span>Launch as Priya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Persona 2: Sarah */}
            <div className="p-6 rounded-3xl bg-white border border-[#7696B8]/40 shadow-card hover:shadow-lg transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#7696B8] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    S
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-bold text-[#243B5A]">Sarah Jenkins</h4>
                    <span className="text-[11px] font-semibold text-[#46617E]">Employer Recruiter Role</span>
                  </div>
                </div>
                <p className="text-xs text-[#525666] leading-relaxed">
                  Talent acquisition leader at InnovateTech. Post inclusive returnships, review candidate Career Gap Passports, and schedule comeback interviews.
                </p>
              </div>

              <button
                onClick={() => demoLogin('EMPLOYER')}
                className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <span>Launch as Sarah</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Persona 3: Elena */}
            <div className="p-6 rounded-3xl bg-white border border-[#A84F70]/40 shadow-card hover:shadow-lg transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#A84F70] to-[#D58AA0] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    E
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-bold text-[#243B5A]">Elena Rostova</h4>
                    <span className="text-[11px] font-semibold text-[#A84F70]">Platform Admin Role</span>
                  </div>
                </div>
                <p className="text-xs text-[#525666] leading-relaxed">
                  Ecosystem administrator managing platform metrics, community post moderation queues, user role elevation, and security audit logs.
                </p>
              </div>

              <button
                onClick={() => demoLogin('ADMIN')}
                className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <span>Launch as Elena</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};
