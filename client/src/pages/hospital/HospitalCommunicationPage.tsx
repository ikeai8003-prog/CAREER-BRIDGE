import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  Send,
  User,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';

export const HospitalCommunicationPage: React.FC = () => {
  const [threads, setThreads] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadThreads = async () => {
    setLoadingThreads(true);
    setError(null);
    try {
      const res = await api.getHospitalMessageThreads();
      const list = res.threads || [];
      setThreads(list);
      if (!selectedPatientId && list.length > 0) {
        setSelectedPatientId(list[0].patientUserId);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load patient conversations.');
    } finally {
      setLoadingThreads(false);
    }
  };

  const loadMessages = async (patientUserId: string) => {
    setLoadingMessages(true);
    try {
      const res = await api.getHospitalPatientMessages(patientUserId);
      setMessages(res.messages || []);
      setThreads((prev) =>
        prev.map((t) => (t.patientUserId === patientUserId ? { ...t, unreadCount: 0 } : t))
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      loadMessages(selectedPatientId);
    }
  }, [selectedPatientId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !messageText.trim()) return;
    setSending(true);
    setError(null);
    try {
      await api.sendHospitalPatientMessage(selectedPatientId, messageText.trim());
      setMessageText('');
      await loadMessages(selectedPatientId);
      await loadThreads();
    } catch (err: any) {
      setError(err?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const selectedThread = threads.find((t) => t.patientUserId === selectedPatientId);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs">
        <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
          Patient Communication
        </h1>
        <p className="text-sm text-[#777985] mt-1">
          Secure two-way clinical messaging and follow-up guidance with authorized expectant mothers.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[520px]">
        {/* Left: Threads */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E9E4E5] p-4 shadow-xs space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#777985] px-2 pb-2 border-b border-[#E9E4E5]">
            Authorized Patients ({threads.length})
          </p>
          {loadingThreads ? (
            <div className="py-10 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto" />
            </div>
          ) : threads.length === 0 ? (
            <p className="text-xs text-[#777985] p-4 text-center">
              No authorized patients available to message yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {threads.map((t) => (
                <button
                  key={t.patientUserId}
                  type="button"
                  onClick={() => setSelectedPatientId(t.patientUserId)}
                  className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                    selectedPatientId === t.patientUserId
                      ? 'bg-[#E8F0F8]/60 border-[#243B5A]/40'
                      : 'bg-[#FFFCFA] border-[#E9E4E5] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#243B5A] truncate">{t.patientName}</span>
                    {t.unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#A84F70] text-white text-[10px] font-bold">
                        {t.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#777985] truncate mt-0.5">
                    {t.lastMessage || 'Start a clinical care conversation'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Active Thread */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E9E4E5] flex flex-col shadow-xs overflow-hidden">
          {selectedThread ? (
            <>
              <div className="px-6 py-4 border-b border-[#E9E4E5] flex items-center justify-between bg-[#FFFCFA]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-[#243B5A]">{selectedThread.patientName}</h2>
                    <p className="text-xs text-[#777985]">
                      {selectedThread.patientEmail}
                      {selectedThread.trimester ? ` • ${selectedThread.trimester}` : ''}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Consent Active
                </span>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
                {loadingMessages ? (
                  <div className="py-10 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#777985]">
                    <MessageSquare className="w-8 h-8 text-[#7696B8] mx-auto mb-2" />
                    No messages yet. Send a care update or pre-visit instruction below.
                  </div>
                ) : (
                  messages.map((m) => {
                    const isHospital = m.senderType === 'HOSPITAL';
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isHospital ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                            isHospital
                              ? 'bg-[#243B5A] text-white'
                              : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'
                          }`}
                        >
                          <p className={`text-[10px] font-bold mb-1 ${isHospital ? 'text-white/80' : 'text-[#A84F70]'}`}>
                            {m.senderName}
                          </p>
                          <p className="leading-relaxed">{m.messageText}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-[#E9E4E5] flex gap-2 bg-[#FFFCFA]">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Write a clinical follow-up or pre-visit instruction..."
                  className="flex-1 px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-white text-sm text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
                />
                <button
                  type="submit"
                  disabled={sending || !messageText.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sending ? 'Sending...' : 'Send'}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-10 text-sm text-[#777985]">
              Select a patient thread to view or send messages.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

