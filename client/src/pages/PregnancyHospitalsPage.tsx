import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Building2 } from 'lucide-react';
import { HospitalSuggestionsSection } from '../components/healthcare/HospitalSuggestionsSection';

interface PregnancyHospitalsPageProps {
  onNavigate: (tab: string) => void;
}

export const PregnancyHospitalsPage: React.FC<PregnancyHospitalsPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const preferredHospital =
    user?.profile?.preferredHospitalName || user?.profile?.hospitalPreference;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Hospital Facilities Directory</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Accredited Maternity Hospitals & Birthing Centers
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              {preferredHospital
                ? `Current preferred hospital: ${preferredHospital}`
                : 'Select a preferred facility for antenatal checkups and delivery support (optional).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shrink-0"
          >
            Healthcare & Visits Portal
          </button>
        </div>
      </div>

      <HospitalSuggestionsSection />
    </div>
  );
};

