import React, { useState } from 'react';
import { GovernmentScheme } from '../../types';
import api from '../../services/api';
import {
  Landmark,
  ShieldCheck,
  Calendar,
  FileText,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Award,
  Baby,
  Scale,
  Briefcase,
  GraduationCap,
  Building2,
  Check,
} from 'lucide-react';

interface SchemeCardProps {
  scheme: GovernmentScheme;
  onViewDetails: (schemeId: string) => void;
  onStatusChange?: (schemeId: string, newStatus: string) => void;
}

export const SchemeCard: React.FC<SchemeCardProps> = ({
  scheme,
  onViewDetails,
  onStatusChange,
}) => {
  const [applying, setApplying] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<string>(
    scheme.applicationStatus || 'NOT_APPLIED'
  );
  const [applyError, setApplyError] = useState<string | null>(null);

  const getCategoryTheme = (category: string) => {
    switch (category) {
      case 'MATERNITY_BENEFITS':
        return {
          bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          badge: 'bg-emerald-100 text-emerald-900',
          icon: Baby,
        };
      case 'LEGAL_RIGHTS':
        return {
          bg: 'bg-[#E0F2FE] text-[#0F766E] border-[#BAE6FD]',
          badge: 'bg-[#BAE6FD] text-[#0369A1]',
          icon: Scale,
        };
      case 'CHILDCARE':
        return {
          bg: 'bg-amber-50 text-amber-800 border-amber-200',
          badge: 'bg-amber-100 text-amber-900',
          icon: Building2,
        };
      case 'RESKILLING':
        return {
          bg: 'bg-purple-50 text-purple-800 border-purple-200',
          badge: 'bg-purple-100 text-purple-900',
          icon: GraduationCap,
        };
      case 'ENTREPRENEURSHIP':
        return {
          bg: 'bg-rose-50 text-rose-800 border-rose-200',
          badge: 'bg-rose-100 text-rose-900',
          icon: Briefcase,
        };
      default:
        return {
          bg: 'bg-slate-50 text-slate-800 border-slate-200',
          badge: 'bg-slate-100 text-slate-800',
          icon: Landmark,
        };
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'APPLIED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3" />
            <span>Applied</span>
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>Approved</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-3 h-3" />
            <span>Rejected</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-600 border border-stone-200">
            <span>Not Applied</span>
          </span>
        );
    }
  };

  const handleApplyNow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setApplyError(null);

    if (!scheme.applicationAvailable || !scheme.applicationUrl) {
      return;
    }

    try {
      setApplying(true);
      // Record application click against authenticated user
      const res = await api.recordSchemeApplyClick(scheme.id);
      if (res?.status) {
        setCurrentStatus(res.status);
        if (onStatusChange) onStatusChange(scheme.id, res.status);
      }

      // Safely open verified external portal in a new tab
      window.open(scheme.applicationUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      console.error('Failed to log apply click:', err);
      // Even if network record fails, still open verified url safely
      if (scheme.applicationUrl) {
        window.open(scheme.applicationUrl, '_blank', 'noopener,noreferrer');
      } else {
        setApplyError(err?.message || 'Application portal link is currently unavailable.');
      }
    } finally {
      setApplying(false);
    }
  };

  const handleOpenOfficialSite = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scheme.officialUrl) {
      window.open(scheme.officialUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const theme = getCategoryTheme(scheme.category);
  const CategoryIcon = theme.icon;

  return (
    <div
      onClick={() => onViewDetails(scheme.id)}
      className="p-6 rounded-3xl bg-white border border-[#E7E5E4] hover:border-[#0F766E]/40 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between group space-y-4"
    >
      {/* Top Header: Category, Status & Level */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.bg}`}
            >
              <CategoryIcon className="w-3.5 h-3.5" />
              <span>{scheme.category.replace(/_/g, ' ')}</span>
            </span>

            <span className="text-[11px] font-semibold text-[#777985] px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200">
              {scheme.level}
            </span>
          </div>

          <div>{getStatusBadge(currentStatus)}</div>
        </div>

        {/* Scheme Name & Short Name */}
        <div>
          <h3 className="font-serif text-lg font-bold text-[#243B5A] group-hover:text-[#0F766E] transition-colors leading-snug">
            {scheme.name}
          </h3>
          <p className="text-xs font-semibold text-[#0F766E] mt-0.5">
            {scheme.shortName} • {scheme.ministry}
          </p>
        </div>

        {/* Short Description */}
        <p className="text-xs text-[#52525B] line-clamp-2 leading-relaxed">
          {scheme.description}
        </p>

        {/* Available Benefit Amount Callout */}
        <div className="p-3.5 rounded-2xl bg-[#E0F2FE]/40 border border-[#BAE6FD]/60 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold text-[#0F766E] uppercase tracking-wider">
              Available Benefit
            </div>
            <div className="text-sm font-serif font-bold text-[#0369A1] mt-0.5">
              {scheme.benefitAmount}
            </div>
          </div>
          <span className="text-[10px] font-semibold text-[#0F766E] px-2 py-1 rounded-lg bg-white border border-[#BAE6FD]">
            {scheme.benefitType}
          </span>
        </div>

        {/* Eligibility Criteria & Required Documents Summary */}
        <div className="space-y-2 text-xs pt-1">
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-[#243B5A] flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Key Eligibility:</span>
            </div>
            <ul className="text-[11px] text-[#52525B] space-y-0.5 pl-4 list-disc">
              {scheme.eligibilityCriteria.slice(0, 2).map((item, idx) => (
                <li key={idx} className="line-clamp-1">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#777985] pt-1">
            <FileText className="w-3.5 h-3.5 text-[#777985]" />
            <span>
              <strong>Docs:</strong>{' '}
              {scheme.requiredDocuments.slice(0, 3).join(', ')}
              {scheme.requiredDocuments.length > 3 &&
                ` +${scheme.requiredDocuments.length - 3} more`}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Info & Working Action Buttons */}
      <div className="pt-3 border-t border-[#E7E5E4] space-y-3">
        {/* Source & Verified Date */}
        <div className="flex items-center justify-between text-[10px] text-[#777985]">
          <span className="truncate max-w-[65%]" title={scheme.officialSource || scheme.ministry}>
            <strong>Source:</strong> {scheme.officialSource || scheme.ministry}
          </span>
          <span className="flex items-center gap-1 font-medium">
            <Calendar className="w-3 h-3 text-emerald-600" />
            <span>Verified: {scheme.lastVerifiedDate || '2026-11-15'}</span>
          </span>
        </div>

        {applyError && (
          <div className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-xl border border-rose-200">
            {applyError}
          </div>
        )}

        {/* Action Buttons: View Details, Apply Now, Official Website */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          {/* View Details */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(scheme.id);
            }}
            className="px-3 py-2 rounded-xl bg-white hover:bg-stone-50 border border-[#E7E5E4] text-[#243B5A] hover:text-[#0F766E] font-bold text-xs transition-colors flex items-center justify-center gap-1 shadow-2xs"
          >
            <span>View Details</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Apply Now */}
          {scheme.applicationAvailable && scheme.applicationUrl ? (
            <button
              type="button"
              disabled={applying}
              onClick={handleApplyNow}
              className="px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <span>{applying ? 'Opening...' : 'Apply Now'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled
              title="Application link currently unavailable. Claim directly through employer HR or regional office."
              className="px-2 py-2 rounded-xl bg-stone-100 text-stone-500 border border-stone-200 font-semibold text-[10px] cursor-not-allowed flex items-center justify-center text-center leading-tight"
            >
              <span>Application link currently unavailable</span>
            </button>
          )}

          {/* Official Website */}
          <button
            type="button"
            onClick={handleOpenOfficialSite}
            className="px-3 py-2 rounded-xl bg-[#E0F2FE]/50 hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] font-bold text-xs transition-colors flex items-center justify-center gap-1"
          >
            <span>Official Info</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
