import React, { useCallback, useEffect, useState } from 'react';
import { Pill, Droplet, Plus, Check, X, Clock, Trash2, Loader2 } from 'lucide-react';
import api from '../../services/api';
import { firstOccurrence, todayLocal } from '../../utils/localTime';
import { refreshReminderNotifications } from '../../native/reminderNotifications';

const SOURCES = [
  { v: 'PRESCRIPTION', l: 'Prescription' }, { v: 'MEDICINE_LABEL', l: 'Medicine label' },
  { v: 'DOCTOR_ADVICE', l: "Doctor's advice" }, { v: 'REPORT_ADVICE', l: 'Report advice' },
];
const STATUS_STYLE: Record<string, string> = {
  TAKEN: 'bg-emerald-100 text-emerald-800', SKIPPED: 'bg-gray-100 text-gray-600', DELAYED: 'bg-amber-100 text-amber-800', PENDING: '',
};
const STATUS_LABEL: Record<string, string> = { TAKEN: 'Taken', SKIPPED: 'Skipped', DELAYED: 'Later' };
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const input = 'mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal';

/** Medicines exactly as prescribed (with a dose log) and a simple water log. Never suggests a medicine or dose. */
export const MedicinesWaterSection: React.FC = () => {
  const day = todayLocal();
  const [meds, setMeds] = useState<{ schedules: any[]; today: any[]; disclaimer: string } | null>(null);
  const [water, setWater] = useState<{ totalMl: number; targetMl: number | null; targetSource: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState<null | { name: string; doseText: string; times: string; days: string; source: string }>(null);
  const [targetDraft, setTargetDraft] = useState<string | null>(null);

  const load = useCallback(() => {
    api.listMedications(day).then(setMeds).catch((e) => setError(e.message));
    api.getHydration(day).then(setWater).catch((e) => setError(e.message));
  }, [day]);
  useEffect(load, [load]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key); setError(null);
    try { await fn(); load(); } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  };

  const saveMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const times = form.times.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
    if (!form.name.trim() || times.length === 0 || !times.every((t) => TIME_RE.test(t))) {
      setError('Enter the medicine name and times like 08:00, 21:00 (as on the prescription or label).');
      return;
    }
    const days = parseInt(form.days, 10);
    const end = days > 0 ? todayLocal(new Date(Date.now() + (days - 1) * 86_400_000)) : undefined;
    run('add', async () => {
      await api.addMedication({
        name: form.name.trim(), doseText: form.doseText.trim(), times, startDate: day, endDate: end,
        source: form.source, remindAt: times.map((t) => firstOccurrence(day, t)),
      });
      setForm(null);
      refreshReminderNotifications();
    });
  };

  const pct = water?.targetMl ? Math.min(100, Math.round((water.totalMl / water.targetMl) * 100)) : null;

  return (
    <section className="bg-white rounded-2xl border border-[#E8DDE2] p-5 space-y-5" aria-label="Medicines and water">
      {error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error}</p>}

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-[#243B5A] flex items-center gap-2"><Pill className="w-4 h-4 text-[#A84F70]" /> Today's medicines</h2>
          {!form && (
            <button type="button" onClick={() => setForm({ name: '', doseText: '', times: '', days: '', source: 'PRESCRIPTION' })}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full border border-[#E8DDE2] text-sm font-semibold text-[#243B5A] hover:bg-[#F8E8ED]">
              <Plus className="w-4 h-4" /> Add medicine
            </button>
          )}
        </div>

        {form && (
          <form onSubmit={saveMedicine} className="mb-4 p-4 rounded-xl border border-[#E8DDE2] bg-[#FFFCFA] space-y-3 cb-step-in" aria-label="New medicine">
            <p className="text-xs text-[#4F6B8A]">Copy exactly what your prescription or medicine label says.</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 text-xs font-semibold text-[#243B5A]">Medicine name
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} className={input} />
              </label>
              <label className="text-xs font-semibold text-[#243B5A]">Dose (as written)
                <input value={form.doseText} onChange={(e) => setForm({ ...form, doseText: e.target.value })} placeholder="e.g. 1 tablet" maxLength={120} className={input} />
              </label>
              <label className="text-xs font-semibold text-[#243B5A]">Times
                <input value={form.times} onChange={(e) => setForm({ ...form, times: e.target.value })} placeholder="08:00, 21:00" required className={input} />
              </label>
              <label className="text-xs font-semibold text-[#243B5A]">For how many days (optional)
                <input type="number" min={1} max={365} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} className={input} />
              </label>
              <label className="text-xs font-semibold text-[#243B5A]">Instruction from
                <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className={`${input} bg-white`}>
                  {SOURCES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="min-h-[44px] px-4 rounded-full text-sm font-semibold text-[#4F6B8A]">Cancel</button>
              <button type="submit" disabled={busy === 'add'} className="min-h-[44px] px-5 rounded-full bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center gap-2">
                {busy === 'add' && <Loader2 className="w-4 h-4 animate-spin" />}Save medicine
              </button>
            </div>
          </form>
        )}

        {meds === null ? <div className="cb-skeleton h-12" /> : meds.today.length === 0 ? (
          <p className="text-sm text-[#4F6B8A]">No medicines scheduled today. Add one from your prescription, or ask the Health assistant.</p>
        ) : (
          <ul className="divide-y divide-[#F1E7EB]">
            {meds.today.map((d) => {
              const key = `${d.scheduleId}-${d.time}`;
              return (
                <li key={key} className="py-3 flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[140px]">
                    <p className="text-sm font-semibold text-[#243B5A]">{d.name}{d.doseText ? ` · ${d.doseText}` : ''}</p>
                    <p className="text-xs text-[#4F6B8A] flex items-center gap-1"><Clock className="w-3 h-3" />{d.time}
                      {d.status !== 'PENDING' && <span className={`ml-2 px-2 rounded-full text-[11px] font-semibold ${STATUS_STYLE[d.status]}`}>{STATUS_LABEL[d.status]}</span>}
                    </p>
                  </div>
                  {(['TAKEN', 'SKIPPED', 'DELAYED'] as const).map((st) => (
                    <button key={st} type="button" disabled={busy === key} aria-pressed={d.status === st}
                      onClick={() => run(key, () => api.logDose(d.scheduleId, { date: day, time: d.time, status: st }))}
                      className={`min-h-[36px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1 ${d.status === st ? 'bg-[#243B5A] text-white border-[#243B5A]' : 'border-[#E8DDE2] text-[#243B5A]'}`}>
                      {st === 'TAKEN' ? <Check className="w-3.5 h-3.5" /> : st === 'SKIPPED' ? <X className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}{STATUS_LABEL[st]}
                    </button>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
        {meds && meds.schedules.length > 0 && (
          <details className="mt-2 text-xs text-[#4F6B8A]">
            <summary className="cursor-pointer font-semibold">All my medicine schedules ({meds.schedules.length})</summary>
            <ul className="mt-2 space-y-1">
              {meds.schedules.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <span className="flex-1">{s.name} · {String(s.timesCsv).replace(/,/g, ', ')}{s.endDate ? ` · until ${s.endDate}` : ''}{s.active ? '' : ' · paused'}</span>
                  <button type="button" onClick={() => run(s.id, () => api.updateMedication(s.id, { active: !s.active }))} className="min-h-[32px] px-2 font-semibold text-[#243B5A]">{s.active ? 'Pause' : 'Resume'}</button>
                  <button type="button" aria-label={`Remove ${s.name}`} onClick={() => window.confirm(`Remove ${s.name} and its reminders?`) && run(s.id, () => api.deleteMedication(s.id))} className="p-1.5 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </li>
              ))}
            </ul>
          </details>
        )}
        {meds?.disclaimer && <p className="mt-2 text-[11px] text-gray-500">{meds.disclaimer}</p>}
      </div>

      <div className="pt-4 border-t border-[#F1E7EB]">
        <h2 className="font-bold text-[#243B5A] flex items-center gap-2 mb-2"><Droplet className="w-4 h-4 text-sky-600" /> Water today</h2>
        {water === null ? <div className="cb-skeleton h-10" /> : (
          <>
            <p className="text-sm text-[#243B5A]"><strong>{water.totalMl} ml</strong>
              {water.targetMl ? <> of {water.targetMl} ml goal{water.targetSource === 'CLINICIAN' ? ' (from your clinician)' : ''}</> : ' · no goal set'}
            </p>
            {pct !== null && <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-sky-500 transition-all duration-500" style={{ width: `${pct}%` }} /></div>}
            <div className="mt-3 flex flex-wrap gap-2">
              {[150, 250, 500].map((ml) => (
                <button key={ml} type="button" disabled={busy === 'water'} onClick={() => run('water', () => api.addWater(ml, day))}
                  className="min-h-[40px] px-3 rounded-full border border-[#E8DDE2] text-sm font-semibold text-[#243B5A] hover:bg-sky-50">+ {ml} ml</button>
              ))}
              {targetDraft === null ? (
                <button type="button" onClick={() => setTargetDraft(String(water.targetMl || ''))} className="min-h-[40px] px-3 text-sm font-semibold text-[#4F6B8A]">
                  {water.targetMl ? 'Change goal' : 'Set a goal'}
                </button>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <input type="number" min={500} max={6000} value={targetDraft} onChange={(e) => setTargetDraft(e.target.value)} aria-label="Water goal in ml" className="w-24 min-h-[40px] px-2 rounded-xl border border-[#E8DDE2] text-sm" />
                  <button type="button" onClick={() => run('target', async () => { await api.setHydrationTarget(targetDraft ? Number(targetDraft) : null, 'USER'); setTargetDraft(null); })}
                    className="min-h-[40px] px-3 rounded-full bg-[#243B5A] text-white text-sm font-semibold">Save</button>
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] text-gray-500">Ask your doctor what amount is right for you; there is no single target for everyone.</p>
          </>
        )}
      </div>
    </section>
  );
};
