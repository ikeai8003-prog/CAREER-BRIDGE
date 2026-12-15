import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { GovernmentScheme, GovernmentSchemeCategory, SchemeEligibilityMatch } from '../types';
import {
  Landmark,
  Search,
  Filter,
  CheckCircle2,
  ExternalLink,
  Phone,
  FileText,
  Sparkles,
  Award,
  ShieldCheck,
  Scale,
  Briefcase,
  GraduationCap,
  Baby,
  Coins,
  ChevronRight,
  Info,
  Bookmark,
  BookmarkCheck,
  Check,
  X,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';

export const GovernmentSchemesPage: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<GovernmentSchemeCategory>('ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Active detail modal
  const [activeScheme, setActiveScheme] = useState<GovernmentScheme | null>(null);

  // Eligibility Wizard
  const [isEligibilityOpen, setIsEligibilityOpen] = useState(false);
  const [eligibilityForm, setEligibilityForm] = useState<Record<string, any>>({
    breakReason: profile?.breakReason || '',
    breakDurationYears: profile?.breakDuration ? (parseInt(profile.breakDuration, 10) || 0) : 0,
    targetGoal: profile?.targetRole ? 'TECH_CAREER' : 'RESTART_WORK',
    hasChildrenUnder6: profile?.lifeSituation === 'PREGNANT' || profile?.lifeSituation === 'MATERNITY_LEAVE',
    qualifications: profile?.skills || '',
  });
  const [missingEligibilityFields, setMissingEligibilityFields] = useState<Array<{ key: string; label: string; type: string }>>([]);
  const [eligibilityResults, setEligibilityResults] = useState<any[] | null>(null);
  const [calculatingEligibility, setCalculatingEligibility] = useState(false);

  // Saved Bookmarks
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_saved_schemes');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Benefit Estimator Mode
  const [estimatorType, setEstimatorType] = useState<'TECH_FELLOWSHIP' | 'ENTREPRENEUR' | 'MATERNITY_CARE'>('TECH_FELLOWSHIP');

  const fetchSchemes = async () => {
    try {
      setLoading(true);
      const res = await api.getSchemes({
        category: selectedCategory === 'ALL' ? undefined : selectedCategory,
        level: selectedLevel === 'ALL' ? undefined : selectedLevel,
        q: searchQuery || undefined,
      });
      setSchemes(res.schemes || []);
    } catch (err) {
      console.error('Failed to load government schemes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, [selectedCategory, selectedLevel]);

  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = bookmarkedIds.includes(id)
      ? bookmarkedIds.filter((item) => item !== id)
      : [...bookmarkedIds, id];
    setBookmarkedIds(updated);
    try {
      localStorage.setItem('careerbridge_saved_schemes', JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save bookmark:', err);
    }
  };

  const runEligibilityCheck = async () => {
    try {
      setCalculatingEligibility(true);
      const res = await api.checkSchemeEligibility(eligibilityForm);
      setEligibilityResults(res.matches || []);
      setMissingEligibilityFields(res.missingFields || []);
    } catch (err) {
      console.error('Failed to evaluate eligibility:', err);
    } finally {
      setCalculatingEligibility(false);
    }
  };

  const categories = [
    { id: 'ALL', label: 'All Schemes', icon: Landmark },
    { id: 'RESKILLING', label: 'Tech & Upskilling', icon: GraduationCap },
    { id: 'MATERNITY_BENEFITS', label: 'Maternity & Cash', icon: Coins },
    { id: 'ENTREPRENEURSHIP', label: 'Business Loans', icon: Briefcase },
    { id: 'CHILDCARE', label: 'Childcare & Crèches', icon: Baby },
    { id: 'LEGAL_RIGHTS', label: 'Workplace Rights', icon: Scale },
  ];

  return (
    <div className="space-y-6 pb-20 w-full max-w-[1840px] mx-auto">

      {/* Sleek Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 p-6 sm:p-10 text-white shadow-xl">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold backdrop-blur-md mb-4 border border-emerald-400/30">
            <Landmark className="w-3.5 h-3.5" />
            <span>Government Support & Entitlements Directory</span>
            <span className="w-1 h-1 rounded-full bg-emerald-400" />
            <span className="text-emerald-200 text-[11px]">Central & Global 2026</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white">
            Government Schemes & Financial Grants <br className="hidden sm:inline" />
            for Career Comeback
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl">
            Access statutory entitlements, research fellowships up to <strong>₹55,000/month</strong>,
            collateral-free business credit, and free subsidized crèches to accelerate your return.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setIsEligibilityOpen(true);
                runEligibilityCheck();
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all shadow-sm flex items-center gap-2 transform hover:-translate-y-0.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Check My Eligibility</span>
            </button>

            <a
              href="#grant-estimator"
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all border border-white/10 flex items-center gap-2"
            >
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>Grant Estimator</span>
            </a>
          </div>
        </div>

        {/* Soft background ambient glow */}
        <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 4 Clean Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/70 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-black text-slate-900">₹55,000/mo</div>
            <div className="text-[11px] text-slate-500 font-medium">WISE-KIRAN Fellowship</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/70 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-black text-slate-900">₹10L - ₹1 Cr</div>
            <div className="text-[11px] text-slate-500 font-medium">Collateral-Free Credit</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-black text-[#243B5A]">26 Weeks Paid</div>
            <div className="text-[11px] text-[#525666] font-medium">Statutory Maternity Law</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/70 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
            <Baby className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-black text-slate-900">Subsidized Daycare</div>
            <div className="text-[11px] text-slate-500 font-medium">Palna National Crèches</div>
          </div>
        </div>
      </div>

      {/* Modern Filter Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-2">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {categories.map((c) => {
            const Icon = c.icon;
            const isSelected = selectedCategory === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.id as GovernmentSchemeCategory)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap font-semibold transition-all flex items-center gap-1.5 ${isSelected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-slate-200/70'
                  }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-400' : 'text-[#525666]'}`} />
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Jurisdiction & Search Input */}
        <div className="flex items-center gap-2">
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          >
            <option value="ALL">All Levels</option>
            <option value="CENTRAL">Central Gov (India)</option>
            <option value="GLOBAL">Global Programs</option>
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchSchemes();
            }}
            className="relative w-full sm:w-56"
          >
            <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, ministry..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 bg-white"
            />
          </form>
        </div>
      </div>

      {/* Clean Schemes Cards Grid */}
      {loading ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-200/60">
          <div className="inline-block animate-spin w-7 h-7 border-3 border-emerald-600 border-t-transparent rounded-full mb-2" />
          <p className="text-xs font-semibold text-slate-500">Loading government schemes...</p>
        </div>
      ) : schemes.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-200/60 p-6">
          <Info className="w-8 h-8 text-[#525666] mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800">No schemes found</h3>
          <p className="text-xs text-slate-500 mt-1">Try resetting filters or searching with different keywords.</p>
          <button
            onClick={() => {
              setSelectedCategory('ALL');
              setSelectedLevel('ALL');
              setSearchQuery('');
            }}
            className="mt-3 px-3.5 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-bold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {schemes.map((scheme) => {
            const isBookmarked = bookmarkedIds.includes(scheme.id);
            return (
              <div
                key={scheme.id}
                onClick={() => setActiveScheme(scheme)}
                className="group bg-white rounded-2xl border border-slate-200/70 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between cursor-pointer hover:border-slate-300"
              >
                <div>
                  {/* Top Ministry Badge & Bookmark */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 line-clamp-1">
                      {scheme.ministry}
                    </span>
                    <button
                      onClick={(e) => toggleBookmark(scheme.id, e)}
                      className={`p-1 rounded-md transition-colors ${isBookmarked
                          ? 'text-amber-700 hover:text-amber-800'
                          : 'text-slate-500 hover:text-slate-700'
                        }`}
                      title={isBookmarked ? 'Saved to Bookmarks' : 'Bookmark scheme'}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Title */}
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug">
                    {scheme.shortName}
                  </h3>

                  {/* Benefit Pill */}
                  <div className="mt-3 py-1.5 px-2.5 rounded-xl bg-emerald-50/80 border border-emerald-100 flex items-center gap-2">
                    <Coins className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-[11px] font-bold text-emerald-900 line-clamp-1">
                      {scheme.benefitAmount}
                    </span>
                  </div>

                  {/* Description */}
                  <p className="mt-3 text-xs text-slate-500 leading-relaxed line-clamp-2">
                    {scheme.description}
                  </p>

                  {/* Criteria Tag */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      Break: {scheme.breakDurationAllowed}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {scheme.benefitType}
                    </span>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 group-hover:text-emerald-700">
                  <span className="flex items-center gap-1">
                    Details & Checklist <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <span className="text-[10px] font-semibold text-[#525666] uppercase">
                    {scheme.level}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Interactive Grant Estimator Card */}
      <section id="grant-estimator" className="mt-8 p-6 sm:p-8 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-2 border border-amber-200/60">
            <Coins className="w-3.5 h-3.5 text-amber-600" />
            <span>Financial Benefits Estimator</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">
            Estimate Your Year-1 Financial Backing
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Select your comeback path to calculate potential fellowships, credit facilities, or childcare savings.
          </p>

          {/* Path Selector Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-6 mb-6">
            <button
              onClick={() => setEstimatorType('TECH_FELLOWSHIP')}
              className={`p-3.5 rounded-xl border text-left transition-all ${estimatorType === 'TECH_FELLOWSHIP'
                  ? 'bg-emerald-50/80 border-emerald-400 text-emerald-950 font-bold'
                  : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100/60'
                }`}
            >
              <div className="text-xs font-bold">Tech Fellowship</div>
              <div className="text-[11px] text-slate-500 font-normal">WISE-KIRAN & PMKVY</div>
            </button>

            <button
              onClick={() => setEstimatorType('ENTREPRENEUR')}
              className={`p-3.5 rounded-xl border text-left transition-all ${estimatorType === 'ENTREPRENEUR'
                  ? 'bg-sky-50/80 border-sky-400 text-sky-950 font-bold'
                  : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100/60'
                }`}
            >
              <div className="text-xs font-bold">Women Business Credit</div>
              <div className="text-[11px] text-slate-500 font-normal">Stand-Up India & Mudra</div>
            </button>

            <button
              onClick={() => setEstimatorType('MATERNITY_CARE')}
              className={`p-3.5 rounded-xl border text-left transition-all ${estimatorType === 'MATERNITY_CARE'
                  ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#243B5A] font-bold'
                  : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100/60'
                }`}
            >
              <div className="text-xs font-bold">Maternal & Crèche</div>
              <div className="text-[11px] text-slate-500 font-normal">PMMVY & Palna Centers</div>
            </button>
          </div>

          {/* Calculated Output Box */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
            <div>
              <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
                Potential Support Value
              </span>
              <div className="text-2xl sm:text-3xl font-black text-white mt-0.5">
                {estimatorType === 'TECH_FELLOWSHIP' && '₹6,60,000 + Grant'}
                {estimatorType === 'ENTREPRENEUR' && '₹10,00,000 - ₹1 Cr'}
                {estimatorType === 'MATERNITY_CARE' && '₹78,000 + Paid Leave'}
              </div>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed max-w-lg">
                {estimatorType === 'TECH_FELLOWSHIP' &&
                  'Includes up to ₹55,000/mo research stipend, project consumables, and certified curriculum fees.'}
                {estimatorType === 'ENTREPRENEUR' &&
                  'Includes collateral-free term credit at concessional rates with up to 18-month moratorium.'}
                {estimatorType === 'MATERNITY_CARE' &&
                  'Includes DBT maternity grant, annual daycare cost savings at subsidized Palna crèches, and full wage protection.'}
              </p>
            </div>

            <button
              onClick={() => {
                setIsEligibilityOpen(true);
                runEligibilityCheck();
              }}
              className="shrink-0 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
            >
              Check My Documents
            </button>
          </div>
        </div>
      </section>

      {/* Scheme Detail Modal */}
      {activeScheme && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 max-h-[88vh] overflow-y-auto shadow-2xl relative">
            <button
              onClick={() => setActiveScheme(null)}
              className="absolute top-5 right-5 p-1.5 rounded-full text-[#525666] hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>

            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {activeScheme.ministry}
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-2">
              {activeScheme.name}
            </h2>

            {/* Benefit Box */}
            <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center gap-2.5">
              <Coins className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <div className="text-[10px] font-bold uppercase text-emerald-800">{activeScheme.benefitType}</div>
                <div className="text-xs font-bold text-emerald-950">{activeScheme.benefitAmount}</div>
              </div>
            </div>

            {/* Overview */}
            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              {activeScheme.description}
            </p>

            {/* Key Benefits */}
            <div className="mt-4">
              <h4 className="text-[11px] font-bold uppercase text-[#525666] mb-1.5">Key Highlights</h4>
              <ul className="space-y-1">
                {(activeScheme.keyBenefits || []).map((b, i) => (
                  <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Documents Checklist */}
            <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <h4 className="text-[11px] font-bold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Documents Needed</span>
              </h4>
              <ul className="space-y-1">
                {(activeScheme.requiredDocuments || []).map((doc, i) => (
                  <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                    <Check className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Actions */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              {activeScheme.helplinePhone && (
                <div className="text-[11px] text-slate-500 font-semibold flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{activeScheme.helplinePhone}</span>
                </div>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={(e) => toggleBookmark(activeScheme.id, e)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors ${bookmarkedIds.includes(activeScheme.id)
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{bookmarkedIds.includes(activeScheme.id) ? 'Saved' : 'Save'}</span>
                </button>

                <a
                  href={activeScheme.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <span>Official Portal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean Eligibility Checker Modal */}
      {isEligibilityOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 max-h-[88vh] overflow-y-auto shadow-2xl relative">
            <button
              onClick={() => setIsEligibilityOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-full text-[#525666] hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>

            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              AI Matchmaker
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Verify Scheme Eligibility
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Personalized matching based on your career break and objectives.
            </p>

            {/* Form */}
            <div className="mt-4 space-y-3.5 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">Career Pause Duration</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="1"
                    value={eligibilityForm.breakDurationYears}
                    onChange={(e) =>
                      setEligibilityForm({ ...eligibilityForm, breakDurationYears: parseInt(e.target.value) })
                    }
                    className="w-full accent-emerald-600"
                  />
                  <span className="shrink-0 font-bold text-xs text-emerald-800 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                    {eligibilityForm.breakDurationYears} {eligibilityForm.breakDurationYears === 1 ? 'Year' : 'Years'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Reason for Career Pause</label>
                <select
                  value={eligibilityForm.breakReason}
                  onChange={(e) => setEligibilityForm({ ...eligibilityForm, breakReason: e.target.value })}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Maternity & Childcare">Maternity & Early Childcare</option>
                  <option value="Family Caregiving">Family & Elder Caregiving</option>
                  <option value="Health & Medical">Health & Medical Pause</option>
                  <option value="Relocation">Relocation / Spousal Move</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Primary Return Goal</label>
                <select
                  value={eligibilityForm.targetGoal}
                  onChange={(e) => setEligibilityForm({ ...eligibilityForm, targetGoal: e.target.value })}
                  className="w-full p-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="TECH_CAREER">Re-enter Tech / IT (Fellowships & Returnships)</option>
                  <option value="ENTREPRENEURSHIP">Launch Independent Business (Subsidized Loans)</option>
                  <option value="CHILDCARE">Subsidized Childcare to Enable Return</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-slate-700 text-xs">Have child(ren) under 6 years?</span>
                <input
                  type="checkbox"
                  checked={eligibilityForm.hasChildrenUnder6}
                  onChange={(e) =>
                    setEligibilityForm({ ...eligibilityForm, hasChildrenUnder6: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-emerald-600 accent-emerald-600"
                />
              </div>

              {missingEligibilityFields.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                  <div className="text-[11px] font-bold text-amber-900">
                    Additional Information Needed (Profile already applied where available):
                  </div>
                  {missingEligibilityFields.map((mf) => (
                    <div key={mf.key}>
                      <label className="block text-[11px] font-semibold text-[#243B5A] mb-1">{mf.label}</label>
                      {mf.type === 'boolean' ? (
                        <select
                          value={String(eligibilityForm[mf.key] ?? '')}
                          onChange={(e) =>
                            setEligibilityForm((prev) => ({ ...prev, [mf.key]: e.target.value === 'true' }))
                          }
                          className="w-full p-2 rounded-lg border border-amber-300 bg-white text-xs"
                        >
                          <option value="">Select Yes / No</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      ) : (
                        <input
                          type={mf.type === 'number' ? 'number' : 'text'}
                          value={eligibilityForm[mf.key] ?? ''}
                          onChange={(e) =>
                            setEligibilityForm((prev) => ({
                              ...prev,
                              [mf.key]: mf.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value,
                            }))
                          }
                          placeholder={`Enter ${mf.label}`}
                          className="w-full p-2 rounded-lg border border-amber-300 bg-white text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={runEligibilityCheck}
                disabled={calculatingEligibility}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                {calculatingEligibility ? 'Matching...' : 'Evaluate Matching Schemes'}
              </button>
            </div>

            {/* Results */}
            {eligibilityResults && (
              <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-bold uppercase text-[#243B5A]">
                  Evaluated Schemes ({eligibilityResults.length})
                </div>

                {eligibilityResults.slice(0, 5).map((match) => {
                  const targetScheme = match.scheme || match;
                  const statusLabel = match.eligibilityStatus || (match.matchPercent >= 70 ? 'ELIGIBLE' : 'NOT_ELIGIBLE');
                  const statusBadgeCls =
                    statusLabel === 'ELIGIBLE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : statusLabel === 'ADDITIONAL_INFORMATION_REQUIRED'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800';
                  return (
                    <div
                      key={targetScheme.id}
                      onClick={() => {
                        setActiveScheme(targetScheme);
                        setIsEligibilityOpen(false);
                      }}
                      className="p-3 rounded-xl border border-slate-200/80 hover:border-emerald-400 bg-slate-50/50 hover:bg-emerald-50/30 transition-all cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">
                            {targetScheme.shortName}
                          </span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${statusBadgeCls}`}>
                            {statusLabel.replace(/_/g, ' ')}
                          </span>
                          {typeof match.matchPercent === 'number' && (
                            <span className="text-[10px] font-bold text-[#243B5A]">
                              {match.matchPercent}%
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{match.matchReason || targetScheme.benefitAmount}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#525666] shrink-0" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default GovernmentSchemesPage;
