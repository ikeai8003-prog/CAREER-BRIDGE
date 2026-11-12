import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { BudgetPlan, SavingsGoal } from '../types';
import {
  PiggyBank,
  DollarSign,
  TrendingUp,
  Plus,
  Trash2,
  CheckCircle2,
  Calculator,
  ShieldAlert,
  Save,
  ArrowRight,
  BookOpen,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';

// Safe currency and number formatting helper
const formatCurrency = (value: number | string | null | undefined): string => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount.toLocaleString('en-IN') : '0';
};

export const FinancePage: React.FC = () => {
  const [budget, setBudget] = useState<BudgetPlan | null>(null);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Return salary calculator state
  const [calcSalary, setCalcSalary] = useState(95000);
  const [calcChildcare, setCalcChildcare] = useState(1600);
  const [calcCommute, setCalcCommute] = useState(250);
  const [projection, setProjection] = useState<any>(null);

  // New goal modal state
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalCurrent, setNewGoalCurrent] = useState('');
  const [showGoalModal, setShowGoalModal] = useState(false);

  const fetchFinanceData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [budgetRes, goalsRes] = await Promise.all([
        api.getBudget().catch(() => ({ budget: null })),
        api.getSavingsGoals().catch(() => ({ goals: [] })),
      ]);
      setBudget(budgetRes?.budget || null);
      setGoals(goalsRes?.goals || []);

      // Calculate initial projection
      const projRes = await api.calculateReturnProjection({
        annualSalary: calcSalary,
        monthlyChildcare: calcChildcare,
        monthlyCommute: calcCommute,
      });
      setProjection(projRes?.projection || null);
    } catch (err: any) {
      console.error('Failed to load finance data:', err);
      setError(err?.message || 'Unable to load your financial records. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinanceData();
  }, []);

  const handleUpdateProjection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.calculateReturnProjection({
        annualSalary: Number(calcSalary),
        monthlyChildcare: Number(calcChildcare),
        monthlyCommute: Number(calcCommute),
      });
      setProjection(res?.projection || null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budget) return;
    try {
      const res = await api.saveBudget(budget);
      setBudget(res.budget);
      alert('Budget plan saved successfully!');
    } catch (err: any) {
      alert(err.message || 'Failed to save budget');
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.addSavingsGoal({
        title: newGoalTitle,
        targetAmount: parseFloat(newGoalTarget),
        currentAmount: parseFloat(newGoalCurrent || '0'),
      });
      setGoals([...goals, res.goal]);
      setShowGoalModal(false);
      setNewGoalTitle('');
      setNewGoalTarget('');
      setNewGoalCurrent('');
    } catch (err: any) {
      alert(err.message || 'Failed to create goal');
    }
  };

  const handleDeleteGoal = async (id: string) => {
    try {
      await api.deleteSavingsGoal(id);
      setGoals(goals.filter(g => g.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const totalIncome = Number(budget?.expectedReturnSalary || 0) + Number(budget?.otherIncome || 0);
  const totalExpenses =
    Number(budget?.childcareExpense || 0) +
    Number(budget?.housingExpense || 0) +
    Number(budget?.transportExpense || 0) +
    Number(budget?.healthcareExpense || 0) +
    Number(budget?.otherExpenses || 0);
  const netSavings = totalIncome - totalExpenses;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600">Loading financial planning data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Error Banner with Retry */}
      {error && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchFinanceData}
            className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-bold transition-colors inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold mb-2 border border-emerald-200">
            <PiggyBank className="w-3.5 h-3.5 text-emerald-600" />
            <span>Return-to-Work Financial Empowerment</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            Financial Planning & Budgeting
          </h2>
          <p className="mt-1 text-xs text-[#777985] max-w-2xl">
            Evaluate your true net take-home salary after childcare expenses, plan monthly budgets, and set transition reserves.
          </p>
        </div>
      </div>

      {/* Return-to-Work Financial Projection Calculator */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-50/70 via-white to-skysoft-50/70 border border-emerald-200/80 shadow-soft">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Return-to-Work Salary & Childcare Calculator
            </h3>
            <p className="text-xs text-slate-500">
              Calculates your true take-home gain minus infant/toddler daycare and transit costs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Inputs */}
          <form onSubmit={handleUpdateProjection} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Target Annual Return Salary ($)
              </label>
              <input
                type="number"
                value={calcSalary}
                onChange={(e) => setCalcSalary(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Estimated Monthly Childcare / Babysitter ($)
              </label>
              <input
                type="number"
                value={calcChildcare}
                onChange={(e) => setCalcChildcare(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Monthly Commute / Work Wardrobe Buffer ($)
              </label>
              <input
                type="number"
                value={calcCommute}
                onChange={(e) => setCalcCommute(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-sm"
            >
              Recalculate Net Projection
            </button>
          </form>

          {/* Results Summary Cards */}
          {projection && (
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white border border-emerald-100 shadow-sm flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Gross Monthly Return</span>
                  <h4 className="text-xl font-extrabold text-slate-900 mt-1">
                    ${formatCurrency(projection.monthlyGross)} / mo
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Estimated Net Take-Home (after taxes): ${formatCurrency(projection.monthlyNetSalary ?? projection.monthlyNet)}
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  Based on 22% standard estimated tax bracket.
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-emerald-100 shadow-sm flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold text-emerald-600 uppercase">Net Monthly Family Gain</span>
                  <h4 className="text-xl font-extrabold text-emerald-700 mt-1">
                    {Number(projection.netTakeHomeAdvantage ?? projection.netTakeHome ?? 0) >= 0 ? '+' : ''}${formatCurrency(projection.netTakeHomeAdvantage ?? projection.netTakeHome)} / mo
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Total annual net family surplus: <strong>{Number(projection.annualNetAdvantage ?? projection.annualNetGain ?? 0) >= 0 ? '+' : ''}${formatCurrency(projection.annualNetAdvantage ?? projection.annualNetGain)}</strong>
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  Childcare represents {formatCurrency(projection.childcarePercentageOfNet)}% of your net pay.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Budget Planner Form */}
      {budget ? (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-card">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Monthly Returnee Budget Planner ({budget.monthYear || 'Current Month'})
              </h3>
              <p className="text-xs text-slate-500">
                Tailor your personal monthly budget to maintain emergency buffers.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-500">
                Net Monthly Balance: <strong className={netSavings >= 0 ? 'text-emerald-700' : 'text-rose-600'}>{netSavings >= 0 ? '+' : ''}${formatCurrency(netSavings)}</strong>
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveBudget} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Expected Monthly Salary ($)
                </label>
                <input
                  type="number"
                  value={budget.expectedReturnSalary ?? ''}
                  onChange={(e) => setBudget({ ...budget, expectedReturnSalary: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Childcare & Daycare ($)
                </label>
                <input
                  type="number"
                  value={budget.childcareExpense ?? ''}
                  onChange={(e) => setBudget({ ...budget, childcareExpense: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Housing & Utilities ($)
                </label>
                <input
                  type="number"
                  value={budget.housingExpense ?? ''}
                  onChange={(e) => setBudget({ ...budget, housingExpense: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Transport & Commute ($)
                </label>
                <input
                  type="number"
                  value={budget.transportExpense ?? ''}
                  onChange={(e) => setBudget({ ...budget, transportExpense: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Healthcare & Wellbeing ($)
                </label>
                <input
                  type="number"
                  value={budget.healthcareExpense ?? ''}
                  onChange={(e) => setBudget({ ...budget, healthcareExpense: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Target Savings Buffer ($)
                </label>
                <input
                  type="number"
                  value={budget.targetSavings ?? ''}
                  onChange={(e) => setBudget({ ...budget, targetSavings: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Save className="w-4 h-4" />
                <span>Save Monthly Budget</span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <PiggyBank className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No Monthly Budget Configured Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create your personalized monthly return-to-work budget to track childcare, commute, and target emergency reserves.
          </p>
          <button
            onClick={() =>
              setBudget({
                id: '',
                userId: '',
                monthYear: new Date().toISOString().slice(0, 7),
                expectedReturnSalary: 0,
                otherIncome: 0,
                childcareExpense: 0,
                housingExpense: 0,
                transportExpense: 0,
                healthcareExpense: 0,
                otherExpenses: 0,
                targetSavings: 0,
                notes: '',
              })
            }
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Initialize Returnee Budget Plan</span>
          </button>
        </div>
      )}

      {/* Savings Goals Tracker */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-card space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Comeback Savings Goals & Transition Reserves
            </h3>
            <p className="text-xs text-slate-500">
              Targeted savings funds to protect against unexpected gaps during your transition.
            </p>
          </div>

          <button
            onClick={() => setShowGoalModal(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Reserve Goal</span>
          </button>
        </div>

        {goals.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-700">No Savings Goals Configured Yet</h4>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              Add a reserve goal (e.g. Daycare Buffer, Upskilling Fund, or 3-Month Emergency Cushion) to track your transition stability.
            </p>
            <button
              onClick={() => setShowGoalModal(true)}
              className="mt-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Reserve Goal</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {goals.map((goal) => {
              const target = Number(goal.targetAmount || 0);
              const current = Number(goal.currentAmount || 0);
              const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
              return (
                <div
                  key={goal.id}
                  className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/50 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <h4 className="text-sm font-bold text-slate-800">{goal.title}</h4>
                      <button
                        onClick={() => handleDeleteGoal(goal.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        aria-label="Delete Goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex justify-between text-xs font-semibold text-slate-600">
                      <span>${formatCurrency(goal.currentAmount)} saved</span>
                      <span>Goal: ${formatCurrency(goal.targetAmount)}</span>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden mt-1.5">
                      <div
                        className="bg-emerald-600 h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 pt-2 border-t border-slate-200/60 flex justify-between items-center text-[11px] text-slate-500 font-semibold">
                    <span>{percent}% Funded</span>
                    <span>Buffer Active</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Financial Literacy Guide */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Transparency Notice:</strong> All calculators and budgets utilize transparent mathematical formulas based exclusively on user-entered values. Career Bridge does not connect to bank accounts or execute transactions. This tool is for illustrative planning and does not constitute certified financial advisory advice.
        </p>
      </div>

      {/* Add Goal Modal */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-3">Add Transition Reserve Goal</h3>
            <form onSubmit={handleCreateGoal} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Goal Title</label>
                <input
                  type="text"
                  required
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder="e.g. 3-Month Emergency Daycare Buffer"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Amount ($)</label>
                <input
                  type="number"
                  required
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                  placeholder="e.g. 4500"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Current Saved ($)</label>
                <input
                  type="number"
                  value={newGoalCurrent}
                  onChange={(e) => setNewGoalCurrent(e.target.value)}
                  placeholder="e.g. 1500"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGoalModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                >
                  Create Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
