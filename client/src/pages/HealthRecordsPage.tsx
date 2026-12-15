import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, FileText, Trash2, Loader2, AlertCircle, Upload, ChevronDown, Pill, CalendarClock, FlaskConical, Hospital, Plus, Pencil, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { refreshReminderNotifications } from '../native/reminderNotifications';
import { Formatted } from '../components/common/Formatted';
import { MedicinesWaterSection } from '../components/health/MedicinesWaterSection';

interface Reminder { id: string; title: string; notes?: string; type: string; repeatRule: string; nextDueAt: string; active: boolean; lastFiredAt?: string | null }
interface ReminderDraft { id?: string; title: string; type: string; repeatRule: string; date: string; time: string; notes: string }
interface SavedReport { id: string; title: string; reportDate?: string; labName?: string; testsJson: string; summary?: string; abnormalCount: number; createdAt: string }

const TYPE_ICON: Record<string, React.ElementType> = { MEDICINE: Pill, TEST: FlaskConical, APPOINTMENT: CalendarClock, OTHER: Bell };
const REPEAT: Record<string, string> = { NONE: 'Once', DAILY: 'Every day', WEEKLY: 'Every week' };
const STATUS: Record<string, string> = {
  LOW: 'bg-amber-100 text-amber-800', HIGH: 'bg-rose-100 text-rose-800', NORMAL: 'bg-emerald-100 text-emerald-800', UNKNOWN: 'bg-gray-100 text-gray-600',
};
const pad = (n: number) => String(n).padStart(2, '0');
const localParts = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
};
const fmt = (v: string) => new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const HealthRecordsPage: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [reports, setReports] = useState<SavedReport[] | null>(null);
  const [visits, setVisits] = useState<any[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReminderDraft | null>(null);
  const [saving, setSaving] = useState(false);

  const openNew = () => setDraft({ title: '', type: 'MEDICINE', repeatRule: 'DAILY', notes: '', ...localParts() });
  const openEdit = (r: Reminder) => setDraft({ id: r.id, title: r.title, type: r.type, repeatRule: r.repeatRule, notes: r.notes || '', ...localParts(r.active ? r.nextDueAt : undefined) });

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const due = new Date(`${draft.date}T${draft.time}`);   // her local time
    if (!draft.title.trim()) { setError('Please give the reminder a name.'); return; }
    if (isNaN(due.getTime()) || due.getTime() < Date.now() - 60_000) { setError('Please choose a time in the future.'); return; }
    setSaving(true); setError(null);
    const body = { title: draft.title.trim(), type: draft.type, repeatRule: draft.repeatRule, notes: draft.notes.trim(), nextDueAt: due.toISOString() };
    try {
      if (draft.id) await api.updateReminder(draft.id, body);
      else await api.createReminder({ ...body, source: 'MANUAL' });
      setDraft(null); load(); refreshReminderNotifications();
    } catch (err: any) { setError(err.message); } finally { setSaving(false); }
  };

  const load = useCallback(() => {
    api.listReminders().then((r) => setReminders(r.reminders)).catch((e) => setError(e.message));
    api.listHealthReports().then((r) => setReports(r.reports)).catch((e) => setError(e.message));
    api.getPatientAppointments().then((r) => setVisits(r.appointments || [])).catch(() => setVisits([]));
  }, []);
  useEffect(load, [load]);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusyId(id); setError(null);
    try { await fn(); load(); refreshReminderNotifications(); } catch (e: any) { setError(e.message); } finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#243B5A]">Visits, Reports &amp; Reminders</h1>
          <p className="text-sm text-[#4F6B8A]">Your saved lab reports and health reminders. Reminders appear in your notifications.</p>
        </div>
        <button type="button" onClick={() => onNavigate('assistant-report')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#243B5A] text-white text-sm font-semibold">
          <Upload className="w-4 h-4" /> Analyse a report
        </button>
      </header>

      {error && <div className="flex gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3"><AlertCircle className="w-4 h-4 mt-0.5" />{error}</div>}

      <section className="bg-white rounded-2xl border border-[#E8DDE2] p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-[#243B5A]">Upcoming hospital visits</h2>
          <button type="button" onClick={() => onNavigate('resources')} className="text-sm font-semibold text-[#C3317A]">Book a visit →</button>
        </div>
        {visits === null ? <div className="cb-skeleton h-12" /> : (() => {
          const today = new Date().toLocaleDateString('en-CA');
          const upcoming = visits.filter((v) => v.appointmentDate >= today && !['CANCELLED', 'REJECTED', 'COMPLETED', 'NO_SHOW'].includes(v.status))
            .sort((a, b) => `${a.appointmentDate}`.localeCompare(`${b.appointmentDate}`));   // next visit first
          return upcoming.length === 0 ? (
            <p className="text-sm text-[#4F6B8A]">No upcoming visits. Book with a partner hospital to get the CareerBridge partner price.</p>
          ) : (
            <ul className="divide-y divide-[#F1E7EB]">
              {upcoming.slice(0, 5).map((v) => (
                <li key={v.id} className="flex items-center gap-3 py-3">
                  <span className="p-2 rounded-xl bg-[#F8E8ED] text-[#A84F70]"><Hospital className="w-4 h-4" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-[#243B5A] truncate">{v.hospitalName}{v.doctorName ? ` · ${v.doctorName}` : ''}</p>
                    <p className="text-xs text-[#4F6B8A]">{v.appointmentDate} at {v.appointmentTime} · {String(v.status).replace(/_/g, ' ').toLowerCase()}</p>
                  </div>
                </li>
              ))}
            </ul>
          );
        })()}
      </section>

      <MedicinesWaterSection />

      <section className="bg-white rounded-2xl border border-[#E8DDE2] p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-[#243B5A]">Reminders</h2>
          {!draft && (
            <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full border border-[#E8DDE2] text-sm font-semibold text-[#243B5A] hover:bg-[#F8E8ED]">
              <Plus className="w-4 h-4" /> Add reminder
            </button>
          )}
        </div>
        {draft && (
          <form onSubmit={saveDraft} className="mb-4 p-4 rounded-xl border border-[#E8DDE2] bg-[#FFFCFA] space-y-3 cb-step-in" aria-label={draft.id ? 'Edit reminder' : 'New reminder'}>
            <label className="block text-xs font-semibold text-[#243B5A]">What to remember
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={120} required
                placeholder="e.g. Iron tablet after lunch" className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#243B5A]">Date
                <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} required className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal" />
              </label>
              <label className="block text-xs font-semibold text-[#243B5A]">Time
                <input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} required className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal" />
              </label>
              <label className="block text-xs font-semibold text-[#243B5A]">Repeat
                <select value={draft.repeatRule} onChange={(e) => setDraft({ ...draft, repeatRule: e.target.value })} className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal bg-white">
                  <option value="NONE">Once</option><option value="DAILY">Every day</option><option value="WEEKLY">Every week</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#243B5A]">Type
                <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })} className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal bg-white">
                  <option value="MEDICINE">Medicine</option><option value="TEST">Test</option><option value="APPOINTMENT">Appointment</option><option value="OTHER">Other</option>
                </select>
              </label>
            </div>
            <label className="block text-xs font-semibold text-[#243B5A]">Note (optional)
              <input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} maxLength={300} className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-[#E8DDE2] text-sm font-normal" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDraft(null)} className="min-h-[44px] px-4 rounded-full text-sm font-semibold text-[#4F6B8A]">Cancel</button>
              <button type="submit" disabled={saving} className="min-h-[44px] px-5 rounded-full bg-[#243B5A] text-white text-sm font-semibold inline-flex items-center gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}{draft.id ? 'Save changes' : 'Add reminder'}
              </button>
            </div>
          </form>
        )}
        {reminders === null ? <div className="space-y-2"><div className="cb-skeleton h-12" /><div className="cb-skeleton h-12" /></div> : reminders.length === 0 ? (
          <p className="text-sm text-[#4F6B8A]">No reminders yet. Upload a report and add the suggested reminders, or ask the Health Reports assistant to remind you of something.</p>
        ) : (
          <ul className="divide-y divide-[#F1E7EB]">
            {reminders.map((r) => {
              const Icon = TYPE_ICON[r.type] || Bell;
              const done = !r.active && r.repeatRule === 'NONE' && !!r.lastFiredAt;   // a one-time reminder that has gone off
              return (
                <li key={r.id} className={`flex items-center gap-3 py-3 ${r.active ? '' : 'opacity-60'}`}>
                  <span className="p-2 rounded-xl bg-[#F8E8ED] text-[#A84F70]"><Icon className="w-4 h-4" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-[#243B5A] line-clamp-2">{r.title}</p>
                    <p className="text-xs text-[#4F6B8A]">{r.active ? `Next: ${fmt(r.nextDueAt)}` : done ? `Done · ${fmt(r.lastFiredAt as string)}` : 'Paused'} · {REPEAT[r.repeatRule] || r.repeatRule}</p>
                    {r.notes && r.notes.trim().toLowerCase() !== r.title.trim().toLowerCase() && <p className="text-xs text-gray-500 line-clamp-2">{r.notes}</p>}
                  </div>
                  {done ? <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-label="Done" /> : (
                    <button type="button" disabled={busyId === r.id} aria-label={r.active ? 'Pause reminder' : 'Resume reminder'} title={r.active ? 'Pause' : 'Resume'}
                      onClick={() => act(r.id, () => api.updateReminder(r.id, { active: !r.active }))}
                      className="p-2 rounded-lg text-[#4F6B8A] hover:bg-[#F8E8ED]">{r.active ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}</button>
                  )}
                  <button type="button" disabled={busyId === r.id} aria-label="Edit reminder" title="Edit"
                    onClick={() => openEdit(r)} className="p-2 rounded-lg text-[#4F6B8A] hover:bg-[#F8E8ED]"><Pencil className="w-4 h-4" /></button>
                  <button type="button" disabled={busyId === r.id} aria-label="Delete reminder" title="Delete"
                    onClick={() => window.confirm(`Delete reminder "${r.title}"?`) && act(r.id, () => api.deleteReminder(r.id))}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-[#E8DDE2] p-4 sm:p-5">
        <h2 className="font-bold text-[#243B5A] mb-3">My reports</h2>
        {reports === null ? <div className="space-y-2"><div className="cb-skeleton h-14" /><div className="cb-skeleton h-14" /></div> : reports.length === 0 ? (
          <p className="text-sm text-[#4F6B8A]">No saved reports yet.</p>
        ) : (
          <ul className="space-y-2">
            {reports.map((r) => {
              let tests: any[] = [];
              try { tests = JSON.parse(r.testsJson); } catch { /* ignore malformed */ }
              const isOpen = open === r.id;
              return (
                <li key={r.id} className="border border-[#F1E7EB] rounded-xl">
                  <div className="flex items-center gap-3 p-3">
                    <FileText className="w-5 h-5 text-[#A84F70] shrink-0" />
                    <button type="button" className="flex-1 min-w-0 text-left" onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen}>
                      <p className="font-semibold text-sm text-[#243B5A] truncate">{r.title}</p>
                      <p className="text-xs text-[#4F6B8A]">{r.reportDate || fmt(r.createdAt)} · {tests.length} tests ·{' '}
                        <span className={r.abnormalCount ? 'text-rose-700 font-semibold' : 'text-emerald-700'}>{r.abnormalCount ? `${r.abnormalCount} outside range` : 'all in range'}</span></p>
                    </button>
                    <ChevronDown className={`w-4 h-4 text-[#4F6B8A] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    <button type="button" disabled={busyId === r.id} aria-label="Delete report" title="Delete"
                      onClick={() => window.confirm(`Delete report "${r.title}"?`) && act(r.id, () => api.deleteHealthReport(r.id))}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  {isOpen && (
                    <div className="px-3 pb-3 overflow-x-auto">
                      <table className="w-full text-xs min-w-[300px]">
                        <tbody>
                          {tests.map((t, k) => (
                            <tr key={k} className="border-t border-[#F1E7EB]">
                              <td className="py-1 pr-2 font-medium text-[#243B5A]">{t.name}</td>
                              <td className="py-1 pr-2 whitespace-nowrap">{t.value} {t.unit || ''}</td>
                              <td className="py-1 pr-2 text-gray-500 whitespace-nowrap">{t.reference || '—'}</td>
                              <td className="py-1"><span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${STATUS[t.status] || STATUS.UNKNOWN}`}>{t.status === 'UNKNOWN' ? '—' : t.status}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {r.summary && <div className="text-xs text-[#4F6B8A] mt-2 space-y-0.5"><Formatted text={r.summary} /></div>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="text-xs text-gray-500">Career Bridge does not diagnose or give medical advice. Always discuss results with your doctor.</p>
    </div>
  );
};
