import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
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
  const [savingBudget, setSavingBudget] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // New Expense form state
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [newCat, setNewCat] = useState('Doctor Consultations');
  const [newDesc, setNewDesc] = useState('');
  const [newAmt, setNewAmt] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    localStorage.setItem('careerbridge_pregnancy_expenses', JSON.stringify(expenses));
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

  const totalSpentSoFar = expenses.reduce((sum, item) => sum + item.amount, 0);
  const estimatedOutOfPocket = Math.max(0, deliveryBudget - insuranceCover);
  const totalFinancialGoal = totalSpentSoFar + estimatedOutOfPocket;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
              <PiggyBank className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Maternity Financial Planner</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Pregnancy, Delivery & Childcare Expense Budget
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              Track trimester medical expenses, project hospital delivery package costs, and plan your insurance coverage with zero guesswork.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('schemes')}
            className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
          >
            <Coins className="w-3.5 h-3.5 text-emerald-600" />
            <span>PMMVY ₹5,000 Scheme</span>
          </button>
        </div>
      </div>

      {/* Financial Metrics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
          <div className="text-xs font-bold text-[#777985]">Antenatal Expenses to Date</div>
          <div className="text-2xl font-serif font-bold text-[#243B5A] mt-1">₹{totalSpentSoFar.toLocaleString()}</div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-1">Recorded across {expenses.length} clinical items</div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
          <div className="text-xs font-bold text-[#777985]">Estimated Delivery Package</div>
          <div className="text-2xl font-serif font-bold text-[#A84F70] mt-1">₹{deliveryBudget.toLocaleString()}</div>
          <div className="text-[10px] text-[#777985] font-semibold mt-1">Hospitalization & delivery suites</div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
          <div className="text-xs font-bold text-[#777985]">Expected Insurance Cover</div>
          <div className="text-2xl font-serif font-bold text-emerald-700 mt-1">₹{insuranceCover.toLocaleString()}</div>
          <div className="text-[10px] text-emerald-600 font-semibold mt-1">Corporate or private maternity cover</div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
          <div className="text-xs font-bold text-[#777985]">Est. Out-of-Pocket Due</div>
          <div className="text-2xl font-serif font-bold text-[#243B5A] mt-1">₹{estimatedOutOfPocket.toLocaleString()}</div>
          <div className="text-[10px] text-amber-700 font-semibold mt-1">Net delivery buffer to maintain</div>
        </div>
      </div>

      {/* Main Budget & Expense Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Itemized Pregnancy Expenses */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base font-bold text-[#243B5A]">Trimester Expense Tracker</h3>
              <p className="text-xs text-[#777985]">Personal itemized medical and diagnostic records</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddExpense((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl bg-[#F8E8ED] text-[#A84F70] font-bold text-xs hover:bg-[#D58AA0]/20 transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddExpense ? 'Close' : 'Add Expense'}</span>
            </button>
          </div>

          {showAddExpense && (
            <form onSubmit={handleAddExpense} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Category</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A]"
                  >
                    <option value="Doctor Consultations">Doctor Consultations</option>
                    <option value="Ultrasounds & Scans">Ultrasounds & Scans</option>
                    <option value="Lab Diagnostics">Lab Diagnostics</option>
                    <option value="Supplements & Regimen">Supplements & Regimen</option>
                    <option value="Hospital Deposit">Hospital Deposit</option>
                    <option value="Baby Gear & Nursery">Baby Gear & Nursery</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 2500"
                    value={newAmt}
                    onChange={(e) => setNewAmt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Description</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Anomaly scan at Cloudnine"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A]"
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

          <div className="space-y-2">
            {expenses.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between text-xs hover:border-[#D58AA0] transition-colors"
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
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Hospital Delivery Package Estimator */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div>
            <h3 className="font-serif text-base font-bold text-[#243B5A]">Delivery Package Estimator</h3>
            <p className="text-xs text-[#777985]">Adjust projections based on your hospital preference</p>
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
              <span className="text-[10px] text-[#777985]">Avg in Bengaluru/Hyderabad: Normal ₹45k–₹65k • C-Sec ₹75k–₹1.1L</span>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Maternity Insurance Covered (₹)</label>
              <input
                type="number"
                value={insuranceCover}
                onChange={(e) => setInsuranceCover(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#777985]">Corporate insurance typically covers ₹50,000 standard delivery</span>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Target Emergency Buffer (₹)</label>
              <input
                type="number"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-[#243B5A] font-bold"
              />
              <span className="text-[10px] text-[#777985]">Recommended reserve for pediatric & newborn emergencies</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 text-xs space-y-1.5">
            <div className="font-bold text-[#243B5A]">Insurance Checklist:</div>
            <div className="text-[11px] text-[#777985] flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-[#A84F70]" /> Submit pre-authorization 48 hours prior
            </div>
            <div className="text-[11px] text-[#777985] flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-[#A84F70]" /> Verify cashless tie-up with chosen facility
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

