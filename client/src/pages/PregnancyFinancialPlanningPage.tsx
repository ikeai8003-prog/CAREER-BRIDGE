import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { GovernmentScheme } from '../types';
import { SchemeCard } from '../components/schemes/SchemeCard';
import { navigateToSchemeDetails } from '../services/router';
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
  HelpCircle,
  Loader2,
  TrendingUp,
  Landmark,
  Search,
  Filter,
  Sparkles,
} from 'lucide-react';

interface PregnancyFinancialPlanningPageProps {
  onNavigate: (tab: string) => void;
}

interface ExpenseItem {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
}

const DEFAULT_PREGNANCY_EXPENSES: ExpenseItem[] = [
  { id: '1', category: 'Ultrasounds & Scans', description: 'First Trimester NT Scan & Dual Marker', amount: 3500, date: '2026-09-10' },
  { id: '2', category: 'Doctor Consultations', description: 'Antenatal Monthly Consultations (3 visits)', amount: 2400, date: '2026-10-15' },
  { id: '3', category: 'Lab Diagnostics', description: 'NIPT / Quadruple Marker Genetic Screening', amount: 8000, date: '2026-10-28' },
  { id: '4', category: 'Supplements & Regimen', description: 'Iron, Calcium & Folic Acid 90-day supply', amount: 1850, date: '2026-11-02' },
];

export const PregnancyFinancialPlanningPage: React.FC<PregnancyFinancialPlanningPageProps> = ({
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
  const [expenses, setExpenses] = useState<ExpenseItem[]>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_pregnancy_expenses');
      return saved ? JSON.parse(saved) : DEFAULT_PREGNANCY_EXPENSES;
    } catch {
      return DEFAULT_PREGNANCY_EXPENSES;
    }
  });

  const [deliveryBudget, setDeliveryBudget] = useState<number>(75000);
  const [insuranceCover, setInsuranceCover] = useState<number>(50000);
  const [savingsTarget, setSavingsTarget] = useState<number>(35000);

  // New Expense form state
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [newCat, setNewCat] = useState('Doctor Consultations');
  const [newDesc, setNewDesc] = useState('');
  const [newAmt, setNewAmt] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));

  // Fetch schemes from MySQL database via Spring Boot backend
  const fetchSchemes = async () => {
    try {
      setLoadingSchemes(true);
      setSchemesError(null);
      const res: any = await api.getSchemes();
      const list = Array.isArray(res) ? res : (Array.isArray(res?.schemes) ? res.schemes : []);
      setSchemes(list);
    } catch (err: any) {
      console.error('Failed to load schemes for pregnancy financial planning:', err);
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
      localStorage.setItem('careerbridge_pregnancy_expenses', JSON.stringify(expenses));
    } catch {
      // ignore storage errors
    }
  }, [expenses]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAmt);
    if (!newDesc.trim() || isNaN(amt) || amt <= 0) return;

    const item: ExpenseItem = {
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

  const totalSpentSoFar = expenses.reduce((sum, item) => sum + item.amount, 0);
  const estimatedOutOfPocket = Math.max(0, deliveryBudget - insuranceCover);
  const totalFinancialGoal = totalSpentSoFar + estimatedOutOfPocket;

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
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md text-[#E0F2FE]">
              <PiggyBank className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Pregnancy Financial Preparedness</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#A84F70]/40 text-[#F8E8ED] text-xs font-bold border border-[#A84F70]/50">
              <ShieldCheck className="w-3.5 h-3.5 text-rose-200" />
              <span>Maternity Protection & Schemes</span>
            </span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">
            Pregnancy Financial Planning & Government Schemes
          </h1>
          <p className="text-sm text-[#F8E8ED]/90 max-w-2xl leading-relaxed">
            Track prenatal medical expenses, project delivery and insurance budgets, and discover verified
            government maternity benefit schemes with safe official redirection.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15 text-xs">
            <div>
              <div className="text-[#E8F0F8] text-[11px] uppercase tracking-wider font-semibold">Total Spent So Far</div>
              <div className="font-bold text-lg text-white mt-0.5">₹{totalSpentSoFar.toLocaleString()}</div>
              <div className="text-[11px] text-[#E0F2FE]">{expenses.length} tracked expenses</div>
            </div>
            <div>
              <div className="text-[#E8F0F8] text-[11px] uppercase tracking-wider font-semibold">Delivery Estimate</div>
              <div className="font-bold text-lg text-white mt-0.5">₹{deliveryBudget.toLocaleString()}</div>
              <div className="text-[11px] text-emerald-200">₹{insuranceCover.toLocaleString()} insured</div>
            </div>
            <div>
              <div className="text-[#E8F0F8] text-[11px] uppercase tracking-wider font-semibold">Out-of-Pocket Goal</div>
              <div className="font-bold text-lg text-white mt-0.5">₹{totalFinancialGoal.toLocaleString()}</div>
              <div className="text-[11px] text-[#E0F2FE]">Incl. ₹{savingsTarget.toLocaleString()} buffer</div>
            </div>
            <div>
              <div className="text-[#E8F0F8] text-[11px] uppercase tracking-wider font-semibold">Available Schemes</div>
              <div className="font-bold text-lg text-white mt-0.5">{schemes.length} Verified</div>
              <div className="text-[11px] text-emerald-200">Central & State Portals</div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. EXPENSE TRACKER & DELIVERY ESTIMATOR                                   */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Expense List */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Coins className="w-5 h-5 text-[#A84F70]" />
                Prenatal Medical Expense Log
              </h2>
              <p className="text-xs text-[#525666] mt-0.5">
                Log prenatal consults, ultrasound scans, blood markers, and nutritional supplements.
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
              <div className="font-bold text-xs text-[#243B5A]">Record New Expense</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#243B5A] mb-1">Category</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] font-medium"
                  >
                    <option value="Doctor Consultations">Doctor Consultations</option>
                    <option value="Ultrasounds & Scans">Ultrasounds & Scans</option>
                    <option value="Lab Diagnostics">Lab Diagnostics</option>
                    <option value="Supplements & Regimen">Supplements & Regimen</option>
                    <option value="Maternity Wear & Comfort">Maternity Wear & Comfort</option>
                    <option value="Hospital Pre-booking">Hospital Pre-booking</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#243B5A] mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 2500"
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
                    placeholder="e.g. Anomaly scan at Cloudnine"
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
                  className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold text-xs hover:bg-[#1B2E46]"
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
                className="p-3.5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between text-xs hover:border-[#D58AA0] transition-colors"
              >
                <div>
                  <div className="font-bold text-[#243B5A]">{item.description}</div>
                  <div className="text-[11px] text-[#525666] mt-0.5">
                    {item.category} • {item.date}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[#243B5A]">₹{item.amount.toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(item.id)}
                    className="text-[#525666] hover:text-rose-600 transition-colors"
                    title="Delete expense"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Col: Hospital Delivery Package Estimator */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div>
            <h3 className="font-serif text-base font-bold text-[#243B5A]">Delivery Package Estimator</h3>
            <p className="text-xs text-[#525666]">Adjust projections based on your hospital preference</p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Estimated Hospital Delivery (₹)</label>
              <input
                type="number"
                value={deliveryBudget}
                onChange={(e) => setDeliveryBudget(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#525666]">Avg in Metro Cities: Normal ₹45k–₹65k • C-Sec ₹75k–₹1.1L</span>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Maternity Insurance Covered (₹)</label>
              <input
                type="number"
                value={insuranceCover}
                onChange={(e) => setInsuranceCover(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#525666]">Corporate insurance typically covers ₹50,000 standard delivery</span>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Target Emergency Buffer (₹)</label>
              <input
                type="number"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#525666]">Recommended reserve for pediatric & newborn emergencies</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 text-xs space-y-1.5">
            <div className="font-bold text-[#243B5A]">Insurance Checklist:</div>
            <div className="text-[11px] text-[#525666] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#A84F70] shrink-0" /> Submit pre-authorization 48 hours prior
            </div>
            <div className="text-[11px] text-[#525666] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#A84F70] shrink-0" /> Verify cashless tie-up with chosen facility
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. SCHEME RESULTS & REDIRECTION SECTION                                   */}
      {/* ========================================================================= */}
      <div className="space-y-6 pt-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E9E4E5] pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Landmark className="w-5 h-5 text-[#A84F70]" />
              <h2 className="font-serif text-2xl font-bold text-[#243B5A]">
                Verified Pregnancy & Maternity Government Schemes
              </h2>
            </div>
            <p className="text-xs text-[#525666] max-w-2xl">
              Verified statutory frameworks, direct benefit cash grants (PMMVY), and health protection schemes.
              Click <span className="font-bold text-[#243B5A]">View Details</span> for document checklists, or{' '}
              <span className="font-bold text-[#243B5A]">Apply Now</span> to open the official application portal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#525666]" />
              <input
                type="text"
                placeholder="Search schemes or benefits..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs text-[#243B5A] placeholder-[#5E6475] focus:outline-none focus:border-[#A84F70] w-48 sm:w-60"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs text-[#243B5A] font-semibold focus:outline-none focus:border-[#A84F70]"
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
                  ? 'bg-[#A84F70] text-white shadow-xs'
                  : 'bg-white text-[#525666] border border-[#E9E4E5] hover:border-[#A84F70] hover:text-[#243B5A]'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  selectedCategory === cat.id ? 'bg-white/20 text-white' : 'bg-[#E9E4E5] text-[#525666]'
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
            <div className="w-8 h-8 border-3 border-[#A84F70]/20 border-t-[#A84F70] rounded-full animate-spin mx-auto" />
            <p className="text-xs font-semibold text-[#525666]">Loading verified government schemes...</p>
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
            <Landmark className="w-10 h-10 text-[#525666]/40 mx-auto" />
            <div className="font-bold text-[#243B5A] text-sm">No matching government schemes found</div>
            <p className="text-xs text-[#525666] max-w-sm mx-auto">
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
