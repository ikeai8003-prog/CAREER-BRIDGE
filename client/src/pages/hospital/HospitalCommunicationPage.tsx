import React, { useEffect, useState, useRef } from 'react';
import {
  MessageSquare,
  Send,
  User,
  AlertCircle,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  Clock,
  CheckCheck,
  Check,
  CornerUpLeft,
  X,
  FileCheck2,
  Search,
  Filter,
  Eye,
} from 'lucide-react';
import api from '../../services/api';
import { HospitalPatientMessage, HospitalMessageAcknowledgement } from '../../types';

const isSameCalendarDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

const formatMessageDateSeparator = (dateStr: string) => {
  const d = new Date(dateStr);
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);

  if (isSameCalendarDay(d, now)) return 'Today';
  if (isSameCalendarDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const renderWhatsAppTicks = (m: HospitalPatientMessage, isMyMessage: boolean) => {
  if (!isMyMessage) return null;

  // Hospital sent the message: recipient is PATIENT. Double blue ticks only when patient read receipt is confirmed.
  const isRead = m.senderType === 'HOSPITAL' ? Boolean(m.isReadByPatient) : Boolean(m.isReadByHospital);
  const isDelivered = isRead || m.status === 'DELIVERED' || m.deliveredAt != null;

  if (isRead) {
    return (
      <span
        title={m.readAt ? `Read ${new Date(m.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Read (Double Blue Ticks)'}
        className="inline-flex items-center text-sky-400 ml-1 shrink-0"
      >
        <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
      </span>
    );
  }

  if (isDelivered) {
    return (
      <span
        title={m.deliveredAt ? `Delivered ${new Date(m.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Delivered (Double Grey Ticks)'}
        className="inline-flex items-center text-slate-300 ml-1 shrink-0"
      >
        <CheckCheck className="w-3.5 h-3.5 stroke-[2]" />
      </span>
    );
  }

  return (
    <span title="Sent to server (Single Grey Tick)" className="inline-flex items-center text-slate-300 ml-1 shrink-0">
      <Check className="w-3.5 h-3.5 stroke-[2]" />
    </span>
  );
};

export const HospitalCommunicationPage: React.FC = () => {
  const [activeViewMode, setActiveViewMode] = useState<'conversations' | 'acknowledgements'>('conversations');
  const [threads, setThreads] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [messages, setMessages] = useState<HospitalPatientMessage[]>([]);
  const [acknowledgements, setAcknowledgements] = useState<HospitalMessageAcknowledgement[]>([]);
  const [allHospitalAcks, setAllHospitalAcks] = useState<HospitalMessageAcknowledgement[]>([]);
  const [loadingAcks, setLoadingAcks] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [replyingToMessage, setReplyingToMessage] = useState<HospitalPatientMessage | null>(null);
  const [threadFilter, setThreadFilter] = useState<'ALL' | 'UNREAD' | 'PENDING_ACK'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [acknowledgingMsgId, setAcknowledgingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
      setAcknowledgements(res.acknowledgements || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleMarkMessageRead = async (messageId: string) => {
    try {
      await api.markHospitalPatientMessageRead(messageId);
      if (selectedPatientId) {
        await loadMessages(selectedPatientId);
        await loadThreads();
      }
    } catch (err: any) {
      console.error('Failed to mark message read:', err);
    }
  };

  const handleMarkAllRead = async () => {
    if (!selectedPatientId) return;
    try {
      await api.markAllHospitalPatientMessagesRead(selectedPatientId);
      await loadMessages(selectedPatientId);
      await loadThreads();
      setSuccess('All patient messages marked as read.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to mark all as read.');
    }
  };

  const loadAllAcknowledgements = async () => {
    setLoadingAcks(true);
    try {
      const res = await api.getHospitalMessageAcknowledgements();
      setAllHospitalAcks(res.acknowledgements || []);
    } catch (err: any) {
      console.error('Failed to load hospital acknowledgements:', err);
    } finally {
      setLoadingAcks(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (!selectedPatientId) return;

    loadMessages(selectedPatientId);
    // Mark patient messages as read when opening conversation
    api.markAllHospitalPatientMessagesRead(selectedPatientId).catch(() => {});

    // Polling every 2.5s for real-time delivery, read receipts, and thread list updates
    const pollTimer = setInterval(async () => {
      try {
        const [res, threadsRes] = await Promise.all([
          api.getHospitalPatientMessages(selectedPatientId),
          api.getHospitalMessageThreads(),
        ]);
        if (res.messages) {
          setMessages(res.messages);
          // Auto-mark incoming patient messages as read while actively viewing thread
          const hasUnreadPatientMsg = res.messages.some((m) => m.senderType === 'PATIENT' && !m.isReadByHospital);
          if (hasUnreadPatientMsg) {
            api.markAllHospitalPatientMessagesRead(selectedPatientId).catch(() => {});
          }
        }
        if (res.acknowledgements) setAcknowledgements(res.acknowledgements);
        if (threadsRes.threads) setThreads(threadsRes.threads);
      } catch (err) {
        // Silent background polling
      }
    }, 2500);

    return () => clearInterval(pollTimer);
  }, [selectedPatientId]);

  useEffect(() => {
    if (activeViewMode === 'acknowledgements') {
      loadAllAcknowledgements();
    }
  }, [activeViewMode]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !messageText.trim()) return;
    setSending(true);
    setError(null);
    setSuccess(null);
    try {
      await api.sendHospitalPatientMessage(
        selectedPatientId,
        messageText.trim(),
        replyingToMessage?.id || undefined
      );
      setMessageText('');
      setReplyingToMessage(null);
      setSuccess('Message and clinical instructions delivered.');
      await loadMessages(selectedPatientId);
      await loadThreads();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleAcknowledgePatientMessage = async (msg: HospitalPatientMessage) => {
    setAcknowledgingMsgId(msg.id);
    setError(null);
    try {
      await api.acknowledgePatientMessage(msg.id, 'Acknowledged by hospital maternity care team.');
      setSuccess('Patient inquiry acknowledged.');
      if (selectedPatientId) {
        await loadMessages(selectedPatientId);
      }
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to acknowledge message.');
    } finally {
      setAcknowledgingMsgId(null);
    }
  };

  const selectedThread = threads.find((t) => t.patientUserId === selectedPatientId);

  // Filtered threads
  const filteredThreads = threads.filter((t) => {
    const matchesSearch =
      !searchQuery.trim() ||
      t.patientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.patientEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.lastMessage?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;
    if (threadFilter === 'UNREAD') return t.unreadCount > 0;
    if (threadFilter === 'PENDING_ACK') return (t.unacknowledgedCount || 0) > 0;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header with View Mode Switch */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
            Patient Communication & Acknowledgements
          </h1>
          <p className="text-sm text-[#525666] mt-1">
            Two-way clinical messaging, patient acknowledgements, and follow-up guidance for authorized mothers.
          </p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1.5 p-1 bg-[#F8F9FA] rounded-2xl border border-[#E9E4E5] shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveViewMode('conversations')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeViewMode === 'conversations'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Conversations</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveViewMode('acknowledgements')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeViewMode === 'acknowledgements'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Patient Acknowledgements</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
          <button type="button" onClick={() => setSuccess(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeViewMode === 'acknowledgements' ? (
        /* =========================================================================
           VIEW MODE 2: PATIENT ACKNOWLEDGEMENTS LOG
           ========================================================================= */
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-600" />
              <h2 className="font-playfair text-lg font-bold text-[#243B5A]">
                Recorded Patient Acknowledgements ({allHospitalAcks.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={loadAllAcknowledgements}
              disabled={loadingAcks}
              className="text-xs text-[#243B5A] hover:text-[#A84F70] font-bold underline"
            >
              {loadingAcks ? 'Refreshing...' : 'Refresh Records'}
            </button>
          </div>

          {loadingAcks ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto" />
              <p className="text-xs text-[#525666]">Loading acknowledgement audit log...</p>
            </div>
          ) : allHospitalAcks.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[#525666]">
              <FileCheck2 className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-[#243B5A]">No Patient Acknowledgements Yet</p>
              <p className="text-xs max-w-md mx-auto">
                When expectant mothers acknowledge notifications or preparation guidelines, formal records will be logged here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#FFFCFA] border-b border-[#E9E4E5] text-[#525666] uppercase tracking-wider font-bold text-[10px]">
                    <th className="p-3.5">Acknowledged By</th>
                    <th className="p-3.5">Timestamp</th>
                    <th className="p-3.5">Message Ref</th>
                    <th className="p-3.5">Acknowledgement Note</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4E5]">
                  {allHospitalAcks.map((ack) => (
                    <tr key={ack.id} className="hover:bg-[#F8F9FA]/60 transition-colors">
                      <td className="p-3.5 font-bold text-[#243B5A]">
                        {ack.acknowledgedByName || 'Patient'}
                      </td>
                      <td className="p-3.5 text-[#525666] font-mono">
                        {new Date(ack.acknowledgedAt).toLocaleString()}
                      </td>
                      <td className="p-3.5 text-[#525666] font-mono text-[11px]">
                        {ack.messageId.slice(0, 12)}...
                      </td>
                      <td className="p-3.5 text-[#243B5A]">
                        {ack.note || 'Confirmed receipt'}
                      </td>
                      <td className="p-3.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Acknowledged</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* =========================================================================
           VIEW MODE 1: TWO-WAY PATIENT CONVERSATIONS
           ========================================================================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[560px]">
          {/* Left Column: Patient Threads */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E9E4E5] p-4 shadow-xs space-y-3 flex flex-col">
            {/* Thread Search & Filters */}
            <div className="space-y-2 pb-2 border-b border-[#E9E4E5]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patient conversations..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] placeholder:text-[#5E6475] focus:outline-none focus:ring-1 focus:ring-[#243B5A]"
                />
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setThreadFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    threadFilter === 'ALL'
                      ? 'bg-[#243B5A] text-white'
                      : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#525666] hover:text-[#243B5A]'
                  }`}
                >
                  All ({threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setThreadFilter('UNREAD')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    threadFilter === 'UNREAD'
                      ? 'bg-[#A84F70] text-white'
                      : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#525666] hover:text-[#A84F70]'
                  }`}
                >
                  Unread ({threads.filter((t) => t.unreadCount > 0).length})
                </button>
                <button
                  type="button"
                  onClick={() => setThreadFilter('PENDING_ACK')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    threadFilter === 'PENDING_ACK'
                      ? 'bg-amber-600 text-white'
                      : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#525666] hover:text-amber-700'
                  }`}
                >
                  Pending Ack ({threads.filter((t) => (t.unacknowledgedCount || 0) > 0).length})
                </button>
              </div>
            </div>

            {/* Threads List */}
            <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[500px]">
              {loadingThreads ? (
                <div className="py-12 text-center space-y-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto" />
                  <p className="text-xs text-[#525666]">Loading conversations...</p>
                </div>
              ) : filteredThreads.length === 0 ? (
                <p className="text-xs text-[#525666] p-4 text-center">
                  No patient conversations match your filter.
                </p>
              ) : (
                filteredThreads.map((t) => {
                  const isSelected = selectedPatientId === t.patientUserId;
                  const hasUnread = t.unreadCount > 0;
                  const hasUnack = (t.unacknowledgedCount || 0) > 0;

                  return (
                    <button
                      key={t.patientUserId}
                      type="button"
                      onClick={() => {
                        setSelectedPatientId(t.patientUserId);
                        setReplyingToMessage(null);
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-[#E8F0F8]/80 border-[#243B5A]/50 shadow-xs'
                          : 'bg-[#FFFCFA] border-[#E9E4E5] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-[#243B5A] truncate">
                          {t.patientName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {hasUnread && (
                            <span className="px-2 py-0.5 rounded-full bg-[#A84F70] text-white text-[10px] font-bold animate-pulse">
                              {t.unreadCount} unread
                            </span>
                          )}
                          {hasUnack && !hasUnread && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[9px] font-bold">
                              Needs Ack
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-[#525666] truncate mt-1">
                        {t.lastMessage ? (
                          <span>
                            {t.lastSenderType === 'HOSPITAL' ? 'You: ' : ''}
                            {t.lastMessage}
                          </span>
                        ) : (
                          'Start clinical communication'
                        )}
                      </p>

                      <div className="flex items-center justify-between mt-1 text-[10px] text-[#525666]">
                        <span>{t.trimester || 'Maternal Patient'}</span>
                        {t.lastMessageAt && (
                          <span>{new Date(t.lastMessageAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Active Conversation */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E9E4E5] flex flex-col shadow-xs overflow-hidden">
            {selectedThread ? (
              <>
                {/* Thread Header */}
                <div className="px-6 py-4 border-b border-[#E9E4E5] flex items-center justify-between bg-[#FFFCFA]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold text-sm">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-sm text-[#243B5A]">{selectedThread.patientName}</h2>
                      <p className="text-xs text-[#525666]">
                        {selectedThread.patientEmail}
                        {selectedThread.trimester ? ` • ${selectedThread.trimester}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {messages.some((m) => !m.isReadByHospital && m.senderType === 'PATIENT') && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1 shadow-xs"
                        title="Mark all patient messages in this thread as read"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark All Read</span>
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" /> Care Authorized
                    </span>
                  </div>
                </div>

                {/* Conversation Feed */}
                <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px] bg-[#FAF9F9]">
                  {loadingMessages ? (
                    <div className="py-12 text-center space-y-2">
                      <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto" />
                      <p className="text-xs text-[#525666]">Loading conversation thread...</p>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#525666] space-y-2">
                      <MessageSquare className="w-8 h-8 text-[#46617E] mx-auto" />
                      <p className="font-bold text-sm text-[#243B5A]">No messages exchanged yet</p>
                      <p>Send prenatal instructions, scan preparation details, or appointment guidance below.</p>
                    </div>
                  ) : (
                    messages.map((m, idx) => {
                      const isHospital = m.senderType === 'HOSPITAL';
                      const formattedTime = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      const originalMsg = m.replyToMessageId ? messages.find((x) => x.id === m.replyToMessageId) : null;
                      const showDateSeparator =
                        idx === 0 ||
                        !isSameCalendarDay(
                          new Date(m.createdAt),
                          new Date(messages[idx - 1].createdAt)
                        );

                      return (
                        <React.Fragment key={m.id}>
                          {/* Date Separator Pill */}
                          {showDateSeparator && (
                            <div className="flex justify-center my-3 select-none">
                              <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#EAE8E6] text-[#555A64] shadow-2xs">
                                {formatMessageDateSeparator(m.createdAt)}
                              </span>
                            </div>
                          )}

                          <div className={`flex flex-col ${isHospital ? 'items-end' : 'items-start'} my-1`}>
                            {/* WhatsApp Speech Bubble Container */}
                            <div
                              className={`max-w-[85%] sm:max-w-[78%] rounded-2xl shadow-xs p-3.5 space-y-1.5 ${
                                isHospital
                                  ? 'bg-[#243B5A] text-white rounded-tr-xs'
                                  : !m.isReadByHospital
                                  ? 'bg-rose-50/70 text-[#243B5A] border-2 border-rose-300 rounded-tl-xs'
                                  : 'bg-white text-[#243B5A] border border-[#E9E4E5] rounded-tl-xs'
                              }`}
                            >
                              {/* Sender info header for received patient messages */}
                              {!isHospital && (
                                <div className="flex items-center gap-1.5 pb-1 border-b border-[#E9E4E5]/60">
                                  <span className="text-[11px] font-bold text-[#243B5A]">{m.senderName}</span>
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30">
                                    Expectant Mother
                                  </span>
                                  {!m.isReadByHospital && (
                                    <span className="ml-auto px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-rose-500 text-white animate-pulse">
                                      NEW
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Quoted Message (if reply) */}
                              {originalMsg && (
                                <div
                                  className={`p-2 rounded-xl text-[11px] border leading-snug ${
                                    isHospital
                                      ? 'bg-[#1B2E46]/80 border-[#7696B8]/40 text-slate-200'
                                      : 'bg-slate-100 border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-1 font-semibold text-[10px] opacity-80 mb-0.5">
                                    <CornerUpLeft className="w-3 h-3" />
                                    <span>
                                      In reply to {originalMsg.senderType === 'HOSPITAL' ? 'Care Team' : originalMsg.senderName}:
                                    </span>
                                  </div>
                                  <p className="italic line-clamp-2 break-words">
                                    "{originalMsg.messageText}"
                                  </p>
                                </div>
                              )}

                              {/* Message Content */}
                              <p className="text-xs leading-relaxed whitespace-pre-wrap select-text">{m.messageText}</p>

                              {/* Bottom Timestamp & WhatsApp Ticks inside bubble */}
                              <div
                                className={`flex items-center justify-end gap-1 pt-0.5 text-[10px] select-none ${
                                  isHospital ? 'text-slate-300' : 'text-[#525666]'
                                }`}
                              >
                                <span>{formattedTime}</span>
                                {renderWhatsAppTicks(m, isHospital)}
                              </div>
                            </div>

                            {/* Interactive Action & Status Bar below bubble */}
                            <div className={`flex flex-wrap items-center gap-2 mt-1 text-[10px] ${isHospital ? 'justify-end text-[#525666]' : 'justify-start text-[#243B5A]'}`}>
                              {isHospital ? (
                                <>
                                  {m.isAcknowledged ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>
                                        Acknowledged by Patient
                                        {m.acknowledgedAt ? ` on ${new Date(m.acknowledgedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                      <Clock className="w-3 h-3 text-amber-600" />
                                      <span>Awaiting Patient Acknowledgement</span>
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  {/* Action: Hospital can mark individual patient message as read */}
                                  {!m.isReadByHospital && (
                                    <button
                                      type="button"
                                      onClick={() => handleMarkMessageRead(m.id)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold hover:bg-blue-100 transition-colors"
                                    >
                                      <CheckCheck className="w-3 h-3 text-blue-600" />
                                      <span>Mark Read</span>
                                    </button>
                                  )}

                                  {/* Action: Hospital can acknowledge patient question */}
                                  {!m.isAcknowledged ? (
                                    <button
                                      type="button"
                                      onClick={() => handleAcknowledgePatientMessage(m)}
                                      disabled={acknowledgingMsgId === m.id}
                                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold hover:bg-emerald-100 transition-colors"
                                      title="Acknowledge patient inquiry"
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>{acknowledgingMsgId === m.id ? 'Acknowledging...' : 'Acknowledge Receipt'}</span>
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>
                                        Acknowledged by Desk
                                        {m.acknowledgedAt ? ` on ${new Date(m.acknowledgedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}
                                      </span>
                                    </span>
                                  )}

                                  {/* Action: Hospital can reply directly to patient question */}
                                  <button
                                    type="button"
                                    onClick={() => setReplyingToMessage(m)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E9E4E5] text-[#A84F70] font-bold hover:bg-[#F8E8ED] transition-colors ml-1"
                                  >
                                    <CornerUpLeft className="w-3 h-3" />
                                    <span>Reply</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })
                  )}
                </div>

                {/* Reply Banner (if active) */}
                {replyingToMessage && (
                  <div className="px-5 py-2.5 bg-[#E8F0F8] border-t border-[#7696B8]/30 flex items-center justify-between text-xs text-[#243B5A]">
                    <div className="flex items-center gap-2 truncate">
                      <CornerUpLeft className="w-3.5 h-3.5 text-[#A84F70] shrink-0" />
                      <span className="font-bold shrink-0">Replying to {replyingToMessage.senderName}:</span>
                      <span className="truncate italic text-[#525666]">"{replyingToMessage.messageText}"</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingToMessage(null)}
                      className="text-xs text-[#525666] hover:text-[#243B5A] font-bold px-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Message Input Form */}
                <form onSubmit={handleSend} className="p-4 border-t border-[#E9E4E5] flex gap-2 bg-[#FFFCFA]">
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={
                      replyingToMessage
                        ? `Replying to ${replyingToMessage.senderName}...`
                        : "Write a clinical follow-up or pre-visit instruction..."
                    }
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-white text-xs sm:text-sm text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50 transition-colors shadow-xs shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sending ? 'Sending...' : 'Send'}</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-sm text-[#525666] space-y-2">
                <User className="w-10 h-10 text-slate-500 mx-auto" />
                <p className="font-bold text-[#243B5A]">Select a patient conversation</p>
                <p className="text-xs">Choose an authorized expectant mother on the left to review communication or send updates.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
