import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { SupportTicket, TicketStatus } from '../../types';
import {
  FileQuestion,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  MessageSquare,
  ShieldCheck,
  RefreshCw,
  Search,
  Filter,
} from 'lucide-react';

interface UserTicketsSectionProps {
  onOpenRaiseModal: () => void;
}

export const UserTicketsSection: React.FC<UserTicketsSectionProps> = ({ onOpenRaiseModal }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchTickets = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getMyTickets();
      setTickets(res.tickets || []);
    } catch (err: any) {
      setError(err.message || "We couldn't load your requests. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const filteredTickets = tickets.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchNum = t.ticketNumber.toLowerCase().includes(q);
      const matchCat = t.category.toLowerCase().includes(q);
      const matchReq = t.requestedValue.toLowerCase().includes(q);
      const matchReason = t.reason.toLowerCase().includes(q);
      return matchNum || matchCat || matchReq || matchReason;
    }
    return true;
  });

  const renderStatusBadge = (status: TicketStatus) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            <span>Pending Review</span>
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
            <RefreshCw className="w-3 h-3 text-blue-600 animate-spin" />
            <span>Under Review</span>
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Approved & Updated</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-600" />
            <span>Declined</span>
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
            <CheckCircle2 className="w-3 h-3 text-purple-600" />
            <span>Completed</span>
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold mb-2 border border-[#D58AA0]/30">
            <ShieldCheck className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Support Tickets & Governance</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#243B5A]">
            Profile Update Requests & Support
          </h2>
          <p className="text-xs text-[#525666] mt-1 max-w-xl leading-relaxed">
            Career journeys and restricted profile details are verified by platform administrators. Track all submitted tickets, review administrative notes, or raise a new request below.
          </p>
        </div>

        <button
          onClick={onOpenRaiseModal}
          className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4 text-[#D58AA0]" />
          <span>Raise New Request</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by ticket # or keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:border-[#7696B8]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Filter className="w-3.5 h-3.5 text-[#525666] shrink-0" />
          {['ALL', 'PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                statusFilter === st
                  ? 'bg-[#243B5A] text-white shadow-2xs'
                  : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#525666] hover:text-[#243B5A]'
              }`}
            >
              {st === 'ALL' ? 'All Tickets' : st.replace(/_/g, ' ')}
            </button>
          ))}
          <button
            onClick={fetchTickets}
            title="Refresh tickets"
            className="p-2 rounded-xl border border-[#E9E4E5] text-[#525666] hover:text-[#243B5A] bg-[#FFFCFA]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tickets List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs space-y-3">
          <RefreshCw className="w-6 h-6 animate-spin text-[#A84F70] mx-auto" />
          <p className="text-xs text-[#525666]">Loading your support tickets...</p>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto border border-[#D58AA0]/30">
            <FileQuestion className="w-7 h-7 text-[#A84F70]" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">No Support Requests Found</h3>
            <p className="text-xs text-[#525666] mt-1 max-w-md mx-auto">
              {searchQuery || statusFilter !== 'ALL'
                ? 'No tickets matched your current filter criteria.'
                : 'Need to transition your journey (e.g. Pregnant to Maternity Leave) or correct professional details? Raise a request to an administrator.'}
            </p>
          </div>
          <button
            onClick={onOpenRaiseModal}
            className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#D58AA0]" />
            <span>Raise Your First Request</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTickets.map((t) => (
            <div
              key={t.id}
              className="p-5 sm:p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card hover:shadow-md transition-all space-y-4"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-[#E9E4E5]">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-[#243B5A] border border-slate-200">
                    {t.ticketNumber}
                  </span>
                  <span className="text-xs font-bold text-[#243B5A]">
                    {t.category.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#525666]">
                    Submitted {t.createdAt ? new Date(t.createdAt).toLocaleDateString() : 'Recent'}
                  </span>
                  {renderStatusBadge(t.status)}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                  <div className="text-[11px] font-bold text-[#525666] uppercase tracking-wider">
                    Change Specification
                  </div>
                  <div>
                    <span className="text-[#525666]">Current Recorded Value: </span>
                    <span className="font-semibold text-[#243B5A]">{t.currentValue || 'Not set'}</span>
                  </div>
                  <div>
                    <span className="text-[#525666]">Requested Modification: </span>
                    <span className="font-bold text-[#A84F70]">{t.requestedValue.replace(/_/g, ' ')}</span>
                  </div>
                  {t.attachmentName && (
                    <div className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-[#E9E4E5]">
                      📎 Attached Reference: <span className="font-medium">{t.attachmentName}</span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                  <div className="text-[11px] font-bold text-[#525666] uppercase tracking-wider">
                    User Explanation
                  </div>
                  <p className="text-xs text-[#243B5A] leading-relaxed">
                    {t.reason}
                  </p>
                </div>
              </div>

              {/* Admin Feedback Box */}
              {(t.adminResponse || t.adminNote) && (
                <div className="p-3.5 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/30 text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-[#243B5A]">
                    <MessageSquare className="w-3.5 h-3.5 text-[#A84F70]" />
                    <span>Administrator Review Response</span>
                    {t.reviewedAt && (
                      <span className="text-[10px] font-normal text-[#525666] ml-auto">
                        Reviewed {(() => { try { const d = new Date(t.reviewedAt); return isNaN(d.getTime()) ? '' : d.toLocaleDateString(); } catch { return ''; } })()}
                      </span>
                    )}
                  </div>
                  {t.adminResponse && (
                    <p className="text-xs text-[#243B5A] font-medium leading-relaxed">
                      "{t.adminResponse}"
                    </p>
                  )}
                  {t.adminNote && (
                    <p className="text-[11px] text-[#525666]">
                      Administrative Note: {t.adminNote}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
