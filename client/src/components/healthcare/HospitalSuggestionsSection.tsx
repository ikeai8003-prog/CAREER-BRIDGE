import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { HealthcareFacility } from '../../types';
import {
  Building2,
  Search,
  MapPin,
  Phone,
  PhoneCall,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  Star,
  Sparkles,
  Heart,
  RefreshCw,
  Filter,
  Info,
} from 'lucide-react';

interface HospitalSuggestionsSectionProps {
  onHospitalSelected?: (hospital: HealthcareFacility) => void;
}

export const HospitalSuggestionsSection: React.FC<HospitalSuggestionsSectionProps> = ({
  onHospitalSelected,
}) => {
  const { user, updateProfileState } = useAuth();
  const [facilities, setFacilities] = useState<HealthcareFacility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string>(user?.profile?.preferredLocation?.split(',')[0] || 'ALL');
  const [facilityType, setFacilityType] = useState<string>('ALL');

  // Currently preferred hospital from user profile
  const [preferredFacilityId, setPreferredFacilityId] = useState<string | null>(
    user?.profile?.preferredHospitalId || null
  );
  const [preferredFacilityName, setPreferredFacilityName] = useState<string | null>(
    user?.profile?.preferredHospitalName || user?.profile?.hospitalPreference || null
  );
  const [savingPreference, setSavingPreference] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // Modal for viewing full details
  const [selectedDetailFacility, setSelectedDetailFacility] = useState<HealthcareFacility | null>(null);

  const fetchFacilities = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getHealthcareFacilities({
        q: searchQuery || undefined,
        city: selectedCity !== 'ALL' ? selectedCity : undefined,
        facilityType: facilityType !== 'ALL' ? facilityType : undefined,
      });
      setFacilities(res.facilities || []);
    } catch (err: any) {
      setError(err.message || "We couldn't load hospital suggestions. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacilities();
  }, [selectedCity, facilityType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchFacilities();
  };

  const handleSelectPreferred = async (facility: HealthcareFacility | null) => {
    setSavingPreference(true);
    setSaveSuccessNotice(null);
    try {
      const facilityId = facility ? facility.id : null;
      const facilityName = facility ? facility.name : null;

      await api.setPreferredHospital(facilityId, facilityName);
      setPreferredFacilityId(facilityId);
      setPreferredFacilityName(facilityName);

      updateProfileState({
        preferredHospitalId: facilityId,
        preferredHospitalName: facilityName,
        hospitalPreference: facilityName,
      });

      setSaveSuccessNotice(
        facility
          ? `Saved ${facility.name} as your preferred maternity hospital.`
          : 'Hospital preference cleared. You can select one later anytime.'
      );

      if (facility && onHospitalSelected) {
        onHospitalSelected(facility);
      }
    } catch (err: any) {
      setError(err.message || "We couldn't save your preferred hospital. Please try again.");
    } finally {
      setSavingPreference(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold mb-2 border border-[#D58AA0]/30">
            <Heart className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Maternal Healthcare Directory</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#243B5A]">
            Find Hospitals & Healthcare Facilities
          </h2>
          <p className="text-xs text-[#777985] mt-1 max-w-xl leading-relaxed">
            Browse verified maternity hospitals, high-risk obstetrics centres, and neonatal care units. Choosing or updating a hospital is completely optional and strictly private from employers.
          </p>
        </div>

        {preferredFacilityName && (
          <div className="p-4 rounded-2xl bg-[#E8F0F8]/70 border border-[#7696B8]/40 text-xs shrink-0 max-w-xs space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7696B8] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#243B5A]" />
              <span>Your Preferred Hospital</span>
            </div>
            <div className="font-bold text-[#243B5A] truncate">{preferredFacilityName}</div>
            <button
              onClick={() => handleSelectPreferred(null)}
              className="text-[10px] text-[#A84F70] hover:underline font-semibold"
            >
              Clear / Change Preference
            </button>
          </div>
        )}
      </div>

      {/* Strict Healthcare Privacy Notice */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#F8E8ED]/60 via-white to-[#E8F0F8]/50 border border-[#D58AA0]/30 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="font-bold text-[#243B5A] text-[11px]">
            Strict Healthcare Confidentiality
          </div>
          <p className="text-[11px] text-[#777985] leading-relaxed">
            Hospital selections, doctors, appointments, and pregnancy data are strictly excluded from recruiter candidate profiles. Selection is optional and not required to access any Career Bridge features.
          </p>
        </div>
      </div>

      {saveSuccessNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveSuccessNotice}</span>
          </div>
          <button
            onClick={() => setSaveSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <form onSubmit={handleSearchSubmit} className="p-4 rounded-3xl bg-white border border-[#E9E4E5] shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-[#777985] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by hospital name, specialty, or area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A] focus:outline-none focus:border-[#7696B8]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* City Dropdown */}
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A] font-medium"
            >
              <option value="ALL">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Hyderabad">Hyderabad</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Delhi">Delhi NCR</option>
              <option value="Chennai">Chennai</option>
              <option value="Pune">Pune</option>
            </select>

            {/* Facility Type */}
            <select
              value={facilityType}
              onChange={(e) => setFacilityType(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A] font-medium"
            >
              <option value="ALL">All Facility Types</option>
              <option value="HOSPITAL">Hospitals & Multi-Specialty</option>
              <option value="MATERNITY_CENTER">Maternity & Birthing Centres</option>
              <option value="CLINIC">Obstetric Clinics</option>
              <option value="NEONATAL_CARE">Neonatal Specialist Units</option>
            </select>

            <button
              type="submit"
              className="px-4 py-2.5 bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold rounded-xl shrink-0"
            >
              Search
            </button>
          </div>
        </div>
      </form>

      {/* Hospital Cards Grid */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs space-y-3">
          <RefreshCw className="w-6 h-6 animate-spin text-[#D58AA0] mx-auto" />
          <p className="text-xs text-[#777985]">Finding verified hospitals and healthcare facilities...</p>
        </div>
      ) : facilities.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs space-y-3">
          <Building2 className="w-8 h-8 text-[#777985] mx-auto" />
          <h3 className="font-serif text-base font-bold text-[#243B5A]">No Facilities Found</h3>
          <p className="text-xs text-[#777985] max-w-md mx-auto">
            Try adjusting your search keyword or city filter to view accredited maternity hospital suggestions.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCity('ALL');
              setFacilityType('ALL');
            }}
            className="px-4 py-2 bg-[#243B5A] text-white text-xs font-bold rounded-xl"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {facilities.map((facility) => {
            const isPreferred =
              preferredFacilityId === facility.id || preferredFacilityName === facility.name;

            return (
              <div
                key={facility.id}
                className={`p-6 rounded-3xl bg-white border transition-all flex flex-col justify-between shadow-card hover:shadow-lg ${
                  isPreferred ? 'border-[#D58AA0] ring-2 ring-[#D58AA0]/20' : 'border-[#E9E4E5]'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30">
                      {facility.city}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {facility.isVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Verified Provider</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{facility.rating.toFixed(1)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Hospital Name */}
                  <h3 className="font-serif text-base font-bold text-[#243B5A] leading-snug">
                    {facility.name}
                  </h3>

                  {/* Location & Distance */}
                  <div className="space-y-1 text-xs text-[#777985]">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#A84F70] shrink-0 mt-0.5" />
                      <span className="line-clamp-2 leading-tight">{facility.location}</span>
                    </div>
                    {facility.distanceEstimate && (
                      <div className="text-[11px] font-semibold text-[#7696B8] pl-5">
                        Approx. {facility.distanceEstimate} away
                      </div>
                    )}
                  </div>

                  {/* Verified Specialties Tags */}
                  <div className="pt-2 border-t border-[#E9E4E5]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] mb-1.5">
                      Specialties
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {facility.specialties.split(',').slice(0, 3).map((spec, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2 py-0.5 rounded-lg bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A] font-medium"
                        >
                          {spec.trim()}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Phone & Emergency */}
                  <div className="pt-2 border-t border-[#E9E4E5] space-y-1 text-xs">
                    <div className="flex items-center justify-between text-[#777985]">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#7696B8]" />
                        <span>Desk:</span>
                      </span>
                      <span className="font-mono font-bold text-[#243B5A]">{facility.phone}</span>
                    </div>
                    {facility.emergencyPhone && (
                      <div className="flex items-center justify-between text-rose-700 font-bold text-[11px]">
                        <span className="flex items-center gap-1">
                          <PhoneCall className="w-3 h-3 text-rose-600" />
                          <span>24/7 SOS:</span>
                        </span>
                        <span>{facility.emergencyPhone}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-5 pt-4 border-t border-[#E9E4E5] space-y-2">
                  <div className="flex items-center gap-2">
                    {facility.appointmentUrl && (
                      <a
                        href={facility.appointmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold text-center flex items-center justify-center gap-1 transition-colors"
                      >
                        <span>Book Visit</span>
                        <ExternalLink className="w-3 h-3 text-[#D58AA0]" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedDetailFacility(facility)}
                      className="py-2 px-3 rounded-xl border border-[#E9E4E5] hover:bg-[#FFFCFA] text-[#243B5A] text-xs font-bold"
                    >
                      Details
                    </button>
                  </div>

                  {/* Preferred Hospital Selection Button */}
                  <button
                    type="button"
                    disabled={savingPreference}
                    onClick={() => handleSelectPreferred(isPreferred ? null : facility)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      isPreferred
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                        : 'bg-white border border-[#E9E4E5] hover:border-[#D58AA0] text-[#777985] hover:text-[#A84F70]'
                    }`}
                  >
                    {isPreferred ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Selected as Preferred Hospital</span>
                      </>
                    ) : (
                      <>
                        <Heart className="w-3.5 h-3.5 text-[#D58AA0]" />
                        <span>Save as Preferred Hospital (Optional)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Facility Details Modal */}
      {selectedDetailFacility && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#243B5A]" />
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  {selectedDetailFacility.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDetailFacility(null)}
                className="text-[#777985] hover:text-[#243B5A]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#777985] text-[10px] uppercase">Address & Location</div>
                <div className="font-medium text-[#243B5A] mt-0.5">{selectedDetailFacility.location}</div>
                {selectedDetailFacility.distanceEstimate && (
                  <div className="text-[11px] text-[#7696B8] mt-1">
                    Approx. {selectedDetailFacility.distanceEstimate}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#777985] text-[10px] uppercase">Available Specialties</div>
                <div className="font-medium text-[#243B5A] mt-0.5">{selectedDetailFacility.specialties}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                  <div className="font-bold text-[#777985] text-[10px] uppercase">General Desk</div>
                  <div className="font-mono font-bold text-[#243B5A] mt-0.5">{selectedDetailFacility.phone}</div>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                  <div className="font-bold text-rose-800 text-[10px] uppercase">24/7 Emergency SOS</div>
                  <div className="font-mono font-bold text-rose-800 mt-0.5">
                    {selectedDetailFacility.emergencyPhone || '108'}
                  </div>
                </div>
              </div>

              {selectedDetailFacility.websiteUrl && (
                <div>
                  <a
                    href={selectedDetailFacility.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[#243B5A] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <span>Visit Hospital Official Website</span>
                    <ExternalLink className="w-3 h-3 text-[#D58AA0]" />
                  </a>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedDetailFacility(null)}
                className="px-4 py-2 text-[#777985] font-bold text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSelectPreferred(selectedDetailFacility);
                  setSelectedDetailFacility(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold"
              >
                Select as Preferred Hospital
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
