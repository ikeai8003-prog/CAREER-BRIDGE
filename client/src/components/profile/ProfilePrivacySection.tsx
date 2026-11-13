import React from 'react';
import {
  ShieldCheck,
  Lock,
  Eye,
  Briefcase,
  UserCheck,
  Heart,
  Key,
} from 'lucide-react';

interface ProfilePrivacySectionProps {
  onOpenRaiseTicket?: () => void;
}

export const ProfilePrivacySection: React.FC<ProfilePrivacySectionProps> = ({ onOpenRaiseTicket }) => {
  return (
    <div className="rounded-3xl bg-white border border-[#E9E4E5] shadow-xs overflow-hidden">
      {/* Section Header */}
      <div className="p-6 sm:p-8 bg-gradient-to-r from-[#243B5A] to-[#1B2E46] text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[#D58AA0]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="font-playfair text-xl sm:text-2xl font-bold text-white tracking-tight">
                Profile Privacy & Zero-Knowledge Data Protection
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#E8F0F8]/80 mt-2 max-w-2xl leading-relaxed">
              Transparent, role-based safeguards designed to protect personal healthcare, maternity leave timelines, and sensitive profile records.
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        {/* Detailed Privacy Explanations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Item A: How personal information is protected */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#243B5A]/10 text-[#243B5A] flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">How Personal Information is Protected</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                All account credentials, mobile numbers, and personal identifiers are safeguarded with industry-standard TLS 1.3 transit encryption, salted bcrypt hashes, and encrypted database stores. Personal records are strictly protected from unauthorized scraping.
              </p>
            </div>
          </div>

          {/* Item B: Who can access profile information */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#7696B8]/15 text-[#243B5A] flex items-center justify-center shrink-0 mt-0.5">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Who Can Access Profile Information</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                Only authenticated users with verified corporate recruiter credentials or platform administrator privileges have scoped access. Access permissions are dynamically bound to your chosen profile visibility setting above.
              </p>
            </div>
          </div>

          {/* Item C: How professional information is shared with recruiters */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#D58AA0]/20 text-[#A84F70] flex items-center justify-center shrink-0 mt-0.5">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Sharing Professional Info with Recruiters</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                Recruiters receive an empowered resume view emphasizing your skills, verified Career Gap Passport achievements, and pre-break career experience. Unselected personal details remain private and excluded from employer exports.
              </p>
            </div>
          </div>

          {/* Item D: How sensitive pregnancy, maternity & financial info is protected */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#A84F70]/15 text-[#A84F70] flex items-center justify-center shrink-0 mt-0.5">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Sensitive Healthcare & Maternity Protection</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                Pregnancy stage, expected delivery date, maternity leave timelines, postpartum healthcare preferences, and financial budget goals are air-gapped in a private vault. They are <strong>strictly never visible</strong> to employers or included in job application packages.
              </p>
            </div>
          </div>

          {/* Item E: How users can manage their profile visibility */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">User-Driven Visibility Management</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                You maintain real-time authority over your profile discoverability. Manage your visibility preference anytime from Account Settings.
              </p>
            </div>
          </div>

          {/* Item F: How authorized administrators manage restricted changes */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center shrink-0 mt-0.5">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Admin Governance of Restricted Changes</h4>
              <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">
                To prevent fraud and maintain the integrity of verified Career Gap Passports, career journey categories (e.g., transition from Maternity Leave to Returner) require administrative approval via a formal audit-logged ticket.
              </p>
              {onOpenRaiseTicket && (
                <button
                  type="button"
                  onClick={onOpenRaiseTicket}
                  className="mt-2 text-[11px] font-bold text-[#A84F70] hover:text-[#243B5A] underline flex items-center gap-1"
                >
                  Request a Journey Category Change →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

