import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { GovernmentScheme } from '../types';
import { SchemeCard } from '../components/schemes/SchemeCard';
import { navigateToSchemeDetails } from '../services/router';
import {
  calculateMaternityLeaveProgress,
  MaternityLeaveProgress,
} from '../utils/maternityLeaveCalculations';
import {
  PiggyBank,
  Coins,
  ShieldCheck,
  Building2,
  Calendar,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Landmark,
  Scale,
  Baby,
  Calculator,
  Search,
  Filter,
  ArrowRight,
  ExternalLink,
  Clock,
  Sparkles,
  Info,
  ChevronRight,
  HelpCircle,
  Briefcase,
  FileText,
} from 'lucide-react';

interface MaternityFinancialPlanningPageProps {
  onNavigate: (tab: string) => void;
}

interface InfantExpenseItem {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
}

const DEFAULT_INFANT_EXPENSES: InfantExpenseItem[] = [
  { id: '1', category: 'Pediatric Care & Vaccines', description: '6-Week Hexavalent & Rotavirus Immunization', amount: 4800, date: '2026-11-10' },
  { id: '2', category: 'Diapers & Essentials', description: 'Eco-friendly hypoallergenic diapers (monthly box)', amount: 2400, date: '2026-11-15' },
  { id: '3', category: 'Postpartum Mother Nutrition', description: 'Lactation supplements & iron tonics', amount: 1650, date: '2026-11-20' },
  { id: '4', category: 'Crèche / Daycare Registration', description: 'Advance booking deposit for workplace partner crèche', amount: 8500, date: '2026-11-22' },
];

export const MaternityFinancialPlanningPage: React.FC<MaternityFinancialPlanningPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  // Schemes state
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [loadingSchemes, setLoadingSchemes] = useState<boolean>(true);
  const [schemesError, setSchemesError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Expense tracker state
  const [expenses, setExpenses] = useState<InfantExpenseItem[]>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_maternity_expenses');
      return saved ? JSON.parse(saved) : DEFAULT_INFANT_EXPENSES;
    } catch {
      return DEFAULT_INFANT_EXPENSES;
    }
  });

  // Statutory wage & benefits projection state
  const [monthlyGrossSalary, setMonthlyGrossSalary] = useState<number>(75000);
  const [employerCrecheAssistance, setEmployerCrecheAssistance] = useState<number>(5000);
  const [emergencyBufferTarget, setEmergencyBufferTarget] = useState<number>(50000);
  const [monthlyInfantBudget, setMonthlyInfantBudget] = useState<number>(18000);
  const [showAddExpense, setShowAddExpense] = useState<boolean>(false);
  const [newCat, setNewCat] = useState<string>('Pediatric Care & Vaccines');
  const [newDesc, setNewDesc] = useState<string>('');
  const [newAmt, setNewAmt] = useState<string>('');
  const [newDate, setNewDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Compute timeline progress from user's actual profile dates
  const progress: MaternityLeaveProgress = calculateMaternityLeaveProgress({
    leaveStartDate: profile?.leaveStartDate,
    expectedReturnDate: profile?.expectedReturnDate,
    expectedDeliveryDate: profile?.expectedDeliveryDate,
    statutoryWeeks: 26,
  });

  // Fetch schemes from MySQL database via Spring Boot backend
  const fetchSchemes = async () => {
    try {
      setLoadingSchemes(true);
      setSchemesError(null);
      const res: any = await api.getSchemes();
      const list = Array.isArray(res) ? res : (Array.isArray(res?.schemes) ? res.schemes : []);
      setSchemes(list);
    } catch (err: any) {
      console.error('Failed to load schemes for maternity financial planning:', err);
      setSchemesError('Failed to load verified schemes. Please try again.');
    } finally {
      setLoadingSchemes(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('careerbridge_maternity_expenses', JSON.stringify(expenses));
    } catch {
      // ignore storage errors
    }
  }, [expenses]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAmt);
    if (!newDesc.trim() || isNaN(amt) || amt <= 0) return;

    const item: InfantExpenseItem = {
      id: Date.now().toString(),
      category: newCat,
      description: newDesc.trim(),
      amount: amt,
      date: newDate,
    };
    setExpenses((prev) => [item, ...prev]);
    setNewDesc('');
    setNewAmt('');
    setShowAddExpense(false);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSchemeStatusChange = (schemeId: string, newStatus: string) => {
    setSchemes((prev) =>
      prev.map((s) => (s.id === schemeId ? { ...s, applicationStatus: newStatus as any } : s))
    );
  };

  const handleViewSchemeDetails = (schemeId: string) => {
    navigateToSchemeDetails(schemeId);
  };

  // Statutory Wage Calculations (26 weeks = ~6 months full wage continuity under Indian Maternity Benefit Act 2017)
  const totalStatutoryWeeks = 26;
  const weeksCompleted = Math.min(totalStatutoryWeeks, progress.completedWeeks || 0);
  const weeksRemaining = Math.max(0, totalStatutoryWeeks - weeksCompleted);
  const totalMandatedBenefitAmount = Math.round((monthlyGrossSalary * 12 * 26) / 52);
  const benefitDisbursedSoFar = Math.round((totalMandatedBenefitAmount * weeksCompleted) / totalStatutoryWeeks);
  const benefitRemaining = Math.max(0, totalMandatedBenefitAmount - benefitDisbursedSoFar);

  const totalSpentSoFar = expenses.reduce((sum, item) => sum + item.amount, 0);

  // Filter schemes
  const filteredSchemes = schemes.filter((scheme) => {
    const matchesCategory =
      selectedCategory === 'ALL' || scheme.category === selectedCategory;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'APPLIED' && (scheme.applicationStatus === 'APPLIED' || scheme.applicationStatus === 'APPROVED')) ||
      (statusFilter === 'NOT_APPLIED' && (!scheme.applicationStatus || scheme.applicationStatus === 'NOT_APPLIED'));
    const matchesSearch =
      !searchQuery.trim() ||
      scheme.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      scheme.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      scheme.officialSource?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      scheme.keyBenefits?.some((b: string) => b.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesCategory && matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-8 animate-fade-in pb-16 font-sans">
      {/* ========================================================================= */}
      {/* 1. NORDIC CALM HERO BANNER                                               */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white shadow-xl">
        <div className="relative z-10 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md text-[#E0F2FE]">
              <PiggyBank className="w-3.5 h-3.5 text-[#E0F2FE]" />
              <span>Maternity Financial Security & Benefits</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F766E]/40 text-[#E0F2FE] text-xs font-bold border border-[#0F766E]/50">
              <Scale className="w-3.5 h-3.5 text-emerald-300" />
              <span>Maternity Benefit Act 2017 Protected</span>
            </span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">
            Maternity Leave Financial Planning & Government Schemes
          </h1>
          <p className="text-sm text-[#E0F2FE]/90 max-w-2xl leading-relaxed">
            Monitor your 26-week statutory 100% wage continuity, plan infant healthcare and crèche investments,
            and claim verified government maternity grants with direct official application portal access.
          </p>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15 text-xs">
            <div>
              <div className="text-[#E0F2FE]/70 text-[11px] uppercase tracking-wider font-semibold">Statutory Leave</div>
              <div className="font-bold text-lg text-white mt-0.5">{totalStatutoryWeeks} Weeks (100% Paid)</div>
              <div className="text-[11px] text-[#E0F2FE]/80">{weeksRemaining} weeks remaining</div>
            </div>
            <div>
              <div className="text-[#E0F2FE]/70 text-[11px] uppercase tracking-wider font-semibold">Total Mandated Pay</div>
              <div className="font-bold text-lg text-white mt-0.5">₹{totalMandatedBenefitAmount.toLocaleString()}</div>
              <div className="text-[11px] text-emerald-300">₹{benefitRemaining.toLocaleString()} upcoming</div>
            </div>
            <div>
              <div className="text-[#E0F2FE]/70 text-[11px] uppercase tracking-wider font-semibold">Infant Care Spent</div>
              <div className="font-bold text-lg text-white mt-0.5">₹{totalSpentSoFar.toLocaleString()}</div>
              <div className="text-[11px] text-[#E0F2FE]/80">{expenses.length} tracked items</div>
            </div>
            <div>
              <div className="text-[#E0F2FE]/70 text-[11px] uppercase tracking-wider font-semibold">Verified Schemes</div>
              <div className="font-bold text-lg text-white mt-0.5">{schemes.length} Available</div>
              <div className="text-[11px] text-emerald-300">Central & State Portals</div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. STATUTORY WAGE CONTINUITY & CRÈCHE PROJECTION                          */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Statutory Wage Tracker */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#0F766E]" />
                26-Week Statutory Wage Continuity Projection
              </h2>
              <p className="text-xs text-[#777985] mt-0.5">
                Under the Indian Maternity Benefit (Amendment) Act 2017, you are legally entitled to full average daily wages for 26 continuous weeks.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
              Protected by Law
            </span>
          </div>

          {/* Progress bar */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
            <div className="flex justify-between items-center text-xs font-bold text-[#243B5A]">
              <span>Leave Progress: Week {weeksCompleted} of {totalStatutoryWeeks}</span>
              <span className="text-[#0F766E]">{Math.round((weeksCompleted / totalStatutoryWeeks) * 100)}% Consumed</span>
            </div>
            <div className="w-full bg-[#E9E4E5] h-3 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#0F766E] to-[#243B5A] h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((weeksCompleted / totalStatutoryWeeks) * 100))}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[#777985]">
              <span>Start: {profile?.leaveStartDate || 'Leave Started'}</span>
              <span>Expected Return: {profile?.expectedReturnDate || 'Week 26'}</span>
            </div>
          </div>

          {/* Salary Adjustment Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">
                Your Monthly Gross Salary (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={monthlyGrossSalary}
                onChange={(e) => setMonthlyGrossSalary(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-hidden"
              />
              <span className="text-[10px] text-[#777985] mt-1 block">
                Calculated on last 3 months average wage prior to leave commencement
              </span>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">
                Employer Crèche Allowance / Tie-up (₹/mo)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={employerCrecheAssistance}
                onChange={(e) => setEmployerCrecheAssistance(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-hidden"
              />
              <span className="text-[10px] text-[#777985] mt-1 block">
                Mandatory crèche facility or reimbursement for establishments with 50+ staff
              </span>
            </div>
          </div>

          {/* Statutory Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider">Disbursed to Date</div>
              <div className="text-xl font-serif font-bold text-emerald-950 mt-1">
                ₹{benefitDisbursedSoFar.toLocaleString()}
              </div>
              <div className="text-[10px] text-emerald-800 mt-0.5">Based on {weeksCompleted} weeks completed</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#E0F2FE]/70 border border-[#BAE6FD]">
              <div className="text-[11px] font-bold text-[#0369A1] uppercase tracking-wider">Remaining to be Paid</div>
              <div className="text-xl font-serif font-bold text-[#0F766E] mt-1">
                ₹{benefitRemaining.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#0284C7] mt-0.5">{weeksRemaining} weeks remaining</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
              <div className="text-[11px] font-bold text-amber-900 uppercase tracking-wider">Crèche Right</div>
              <div className="text-base font-serif font-bold text-amber-950 mt-1">
                4 Daily Visits
              </div>
              <div className="text-[10px] text-amber-800 mt-0.5">Mandated nursing intervals per day</div>
            </div>
          </div>
        </div>

        {/* Right Col: Statutory Rights Card */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div>
            <h3 className="font-serif text-base font-bold text-[#243B5A] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0F766E]" />
              Your Legal Protections
            </h3>
            <p className="text-xs text-[#777985]">Maternity Benefit Act 2017 & Factories Act</p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Zero Termination Guarantee
              </div>
              <p className="text-[11px] text-[#777985] pl-5.5">
                It is illegal for an employer to terminate, alter terms, or issue notice during maternity leave.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Medical Bonus Entitlement
              </div>
              <p className="text-[11px] text-[#777985] pl-5.5">
                Statutory medical bonus of ₹3,500 if pre-natal confinement care is not provided free by employer.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Work-From-Home Option
              </div>
              <p className="text-[11px] text-[#777985] pl-5.5">
                Mutual agreement for hybrid/remote arrangement following expiry of 26-week period.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Crèche Access within 500m
              </div>
              <p className="text-[11px] text-[#777985] pl-5.5">
                Establishments with 50+ workers must provide crèche access within 500 meters of the office.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. INFANT HEALTHCARE & CRÈCHE EXPENSE TRACKER                             */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Expense List */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Baby className="w-5 h-5 text-[#A84F70]" />
                Infant Care & Crèche Expense Tracker
              </h2>
              <p className="text-xs text-[#777985] mt-0.5">
                Track out-of-pocket costs for pediatrician visits, infant nutrition, vaccinations, and crèche deposits.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddExpense(!showAddExpense)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddExpense ? 'Cancel' : 'Add Expense'}</span>
            </button>
          </div>

          {/* Add Expense Form */}
          {showAddExpense && (
            <form onSubmit={handleAddExpense} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3 animate-fade-in">
              <div className="font-bold text-xs text-[#243B5A]">Record New Infant Care Expense</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#243B5A] mb-1">Category</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] font-medium"
                  >
                    <option value="Pediatric Care & Vaccines">Pediatric Care & Vaccines</option>
                    <option value="Diapers & Essentials">Diapers & Essentials</option>
                    <option value="Postpartum Mother Nutrition">Postpartum Mother Nutrition</option>
                    <option value="Crèche / Daycare Registration">Crèche / Daycare Registration</option>
                    <option value="Baby Gear & Safety">Baby Gear & Safety</option>
                    <option value="Medical Tests & Labs">Medical Tests & Labs</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#243B5A] mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 3500"
                    value={newAmt}
                    onChange={(e) => setNewAmt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#243B5A] mb-1">Description</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 10-week vaccination at Apollo Cradle"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#243B5A] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] font-medium"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F766E] text-white font-bold text-xs hover:bg-[#0d655e]"
                >
                  Save Expense
                </button>
              </div>
            </form>
          )}

          {/* Expenses List */}
          <div className="space-y-2">
            {expenses.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between text-xs hover:border-[#0F766E] transition-colors"
              >
                <div>
                  <div className="font-bold text-[#243B5A]">{item.description}</div>
                  <div className="text-[11px] text-[#777985] mt-0.5">
                    {item.category} • {item.date}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[#243B5A]">₹{item.amount.toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(item.id)}
                    className="text-[#777985] hover:text-rose-600 transition-colors"
                    title="Delete expense"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Col: Monthly Budget Estimator */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div>
            <h3 className="font-serif text-base font-bold text-[#243B5A]">Infant & Crèche Cost Estimator</h3>
            <p className="text-xs text-[#777985]">Plan recurring monthly commitments post-leave</p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Target Monthly Infant Budget (₹)</label>
              <input
                type="number"
                value={monthlyInfantBudget}
                onChange={(e) => setMonthlyInfantBudget(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#777985]">Avg Metro Tier 1: ₹15,000–₹25,000/month (inc. creche)</span>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Emergency Health Buffer (₹)</label>
              <input
                type="number"
                value={emergencyBufferTarget}
                onChange={(e) => setEmergencyBufferTarget(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#777985]">Recommended 3-month medical emergency reserve</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-1.5">
            <div className="font-bold text-[#243B5A]">Government Assistance Insight:</div>
            <div className="text-[11px] text-[#777985] flex items-start gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" />
              <span>Under PMMVY, receive up to ₹5,000–₹6,000 in direct benefit transfers across immunization stages.</span>
            </div>
            <div className="text-[11px] text-[#777985] flex items-start gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" />
              <span>Palna Crèche Scheme provides subsidised daycare across 17,000+ registered urban child centers.</span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. SCHEME RESULTS & REDIRECTION SECTION                                   */}
      {/* ========================================================================= */}
      <div className="space-y-6 pt-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E9E4E5] pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Landmark className="w-5 h-5 text-[#0F766E]" />
              <h2 className="font-serif text-2xl font-bold text-[#243B5A]">
                Maternity & Returnship Government Schemes
              </h2>
            </div>
            <p className="text-xs text-[#777985] max-w-2xl">
              Verified statutory frameworks, direct cash transfer grants, and national career returnship programmes.
              Click <span className="font-bold text-[#243B5A]">View Details</span> for application checklists, or{' '}
              <span className="font-bold text-[#243B5A]">Apply Now</span> to open the official application portal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#777985]" />
              <input
                type="text"
                placeholder="Search schemes or benefits..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs text-[#243B5A] placeholder-[#777985] focus:outline-hidden focus:border-[#0F766E] w-48 sm:w-60"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs text-[#243B5A] font-semibold focus:outline-hidden focus:border-[#0F766E]"
            >
              <option value="ALL">All Application Statuses</option>
              <option value="NOT_APPLIED">Not Applied</option>
              <option value="APPLIED">Applied / Approved</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'All Schemes', count: schemes.length },
            { id: 'MATERNITY_BENEFITS', label: 'Maternity Benefits', count: schemes.filter((s) => s.category === 'MATERNITY_BENEFITS').length },
            { id: 'LEGAL_RIGHTS', label: 'Legal Rights', count: schemes.filter((s) => s.category === 'LEGAL_RIGHTS').length },
            { id: 'CHILDCARE', label: 'Childcare & Crèche', count: schemes.filter((s) => s.category === 'CHILDCARE').length },
            { id: 'RESKILLING', label: 'Career Comeback', count: schemes.filter((s) => s.category === 'RESKILLING').length },
            { id: 'ENTREPRENEURSHIP', label: 'Entrepreneurship', count: schemes.filter((s) => s.category === 'ENTREPRENEURSHIP').length },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 ${
                selectedCategory === cat.id
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'bg-white text-[#777985] border border-[#E9E4E5] hover:border-[#0F766E] hover:text-[#243B5A]'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  selectedCategory === cat.id ? 'bg-white/20 text-white' : 'bg-[#E9E4E5] text-[#777985]'
                }`}
              >
                {cat.count}
              </span>
            </button>
          ))}
        </div>

        {/* Scheme Cards Grid */}
        {loadingSchemes ? (
          <div className="p-12 text-center space-y-3 bg-white rounded-3xl border border-[#E9E4E5]">
            <div className="w-8 h-8 border-3 border-[#0F766E]/20 border-t-[#0F766E] rounded-full animate-spin mx-auto" />
            <p className="text-xs font-semibold text-[#777985]">Loading verified government schemes...</p>
          </div>
        ) : schemesError ? (
          <div className="p-6 rounded-3xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{schemesError}</span>
            </div>
            <button
              type="button"
              onClick={fetchSchemes}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        ) : filteredSchemes.length === 0 ? (
          <div className="p-12 text-center space-y-2 bg-white rounded-3xl border border-[#E9E4E5]">
            <Landmark className="w-10 h-10 text-[#777985]/40 mx-auto" />
            <div className="font-bold text-[#243B5A] text-sm">No matching government schemes found</div>
            <p className="text-xs text-[#777985] max-w-sm mx-auto">
              Try adjusting your category filter, search keyword, or status filter to find verified schemes.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredSchemes.map((scheme) => (
              <SchemeCard
                key={scheme.id}
                scheme={scheme}
                onViewDetails={handleViewSchemeDetails}
                onStatusChange={handleSchemeStatusChange}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
