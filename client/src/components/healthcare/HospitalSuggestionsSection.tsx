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
  Calendar,
  Clock,
  Stethoscope,
  XCircle,
  Loader2,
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

  // Patient Appointments & Booking Modal State
  const [myAppointments, setMyAppointments] = useState<any[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [bookingFacility, setBookingFacility] = useState<HealthcareFacility | null>(null);
  const [facilityDoctors, setFacilityDoctors] = useState<any[]>([]);
  const [facilitySlots, setFacilitySlots] = useState<any[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingDoctorStaffId, setBookingDoctorStaffId] = useState('');
  const [bookingDate, setBookingDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [bookingTime, setBookingTime] = useState('');
  const [bookingVisitType, setBookingVisitType] = useState('ANTENATAL_CHECKUP');
  const [bookingPurpose, setBookingPurpose] = useState('Antenatal Consultation');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccessResult, setBookingSuccessResult] = useState<any | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<any | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');

  // Alternatives State (when doctor is unavailable or fully booked)
  const [alternatives, setAlternatives] = useState<any | null>(null);
  const [loadingAlternatives, setLoadingAlternatives] = useState(false);

  const fetchMyAppointments = async () => {
    try {
      setLoadingAppointments(true);
      const res = await api.getPatientAppointments();
      setMyAppointments(res.appointments || []);
    } catch {
      // ignore when unauthenticated
    } finally {
      setLoadingAppointments(false);
    }
  };

  const loadDoctorsAndSlots = async (hospitalId: string, date: string, doctorStaffId?: string) => {
    try {
      setLoadingSlots(true);
      const [docRes, slotRes] = await Promise.all([
        api.getFacilityDoctors(hospitalId),
        api.getFacilitySlots(hospitalId, date, doctorStaffId || undefined),
      ]);
      setFacilityDoctors(docRes.doctors || []);
      const slots = slotRes.slots || [];
      setFacilitySlots(slots);
      const firstOpen = slots.find((s: any) => s.available);
      setBookingTime(firstOpen ? firstOpen.time : '');

      // Check alternatives in parallel
      api.getAppointmentAlternatives({ hospitalId, doctorStaffId: doctorStaffId || undefined, date })
        .then((alt) => setAlternatives(alt))
        .catch(() => {});
    } catch (err: any) {
      setBookingError(err?.message || 'Unable to load doctor slots.');
    } finally {
      setLoadingSlots(false);
    }
  };

  const openBookingModal = (facility: HealthcareFacility) => {
    const today = new Date().toLocaleDateString('en-CA');
    setBookingFacility(facility);
    setBookingDoctorStaffId('');
    setBookingDate(today);
    setBookingTime('');
    setBookingVisitType('ANTENATAL_CHECKUP');
    setBookingPurpose('Antenatal Consultation');
    setBookingNotes('');
    setBookingError(null);
    setBookingSuccessResult(null);
    setAlternatives(null);
    loadDoctorsAndSlots(facility.id, today);
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingFacility || !bookingDate) {
      setBookingError('Please select a facility and date.');
      return;
    }
    if (!bookingTime) {
      setBookingError('Please select an available time slot from the list above.');
      return;
    }
    try {
      setBookingSubmitting(true);
      setBookingError(null);
      const selectedDoc = facilityDoctors.find((d) => d.id === bookingDoctorStaffId);
      const res = await api.bookPatientAppointment({
        hospitalId: bookingFacility.id,
        doctorStaffId: bookingDoctorStaffId || undefined,
        doctorName: selectedDoc?.fullName || undefined,
        appointmentDate: bookingDate,
        appointmentTime: bookingTime,
        visitType: bookingVisitType,
        purpose: bookingPurpose,
        notes: bookingNotes || undefined,
      });
      const apptId = res.appointmentId || res.appointment?.id;
      const isAutoApproved = res.appointment?.approvalType === 'AUTO_APPROVED' || res.appointment?.status === 'CONFIRMED';
      setBookingSuccessResult({
        id: apptId,
        hospitalName: bookingFacility.name,
        doctorName: res.appointment?.doctorName || selectedDoc?.fullName || 'Consultant Obstetrician',
        date: bookingDate,
        time: bookingTime,
        visitType: bookingVisitType,
        purpose: bookingPurpose,
        status: res.appointment?.status || (isAutoApproved ? 'CONFIRMED' : 'REQUESTED'),
        approvalType: res.appointment?.approvalType || (isAutoApproved ? 'AUTO_APPROVED' : 'PENDING_MANUAL_REVIEW'),
        failureReason: res.appointment?.failureReason,
      });
      setSaveSuccessNotice(
        isAutoApproved
          ? `Appointment #${apptId} AUTO-APPROVED at ${bookingFacility.name} for ${bookingDate} at ${bookingTime}!`
          : `Appointment #${apptId} requested at ${bookingFacility.name} for ${bookingDate} at ${bookingTime}.`
      );
      await fetchMyAppointments();
    } catch (err: any) {
      setBookingError(err?.message || 'Failed to book appointment.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    try {
      await api.cancelPatientAppointment(appointmentId, 'Cancelled by patient');
      setSaveSuccessNotice('Appointment cancelled.');
      await fetchMyAppointments();
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel appointment.');
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleDate || !rescheduleTime) return;
    try {
      setBookingSubmitting(true);
      await api.requestReschedulePatientAppointment(rescheduleTarget.id, {
        appointmentDate: rescheduleDate,
        appointmentTime: rescheduleTime,
      });
      setSaveSuccessNotice(`Reschedule requested for ${rescheduleDate} at ${rescheduleTime}.`);
      setRescheduleTarget(null);
      await fetchMyAppointments();
    } catch (err: any) {
      setError(err?.message || 'Failed to request reschedule.');
    } finally {
      setBookingSubmitting(false);
    }
  };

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

  useEffect(() => {
    fetchMyAppointments();
  }, []);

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
          <p className="text-xs text-[#525666] mt-1 max-w-xl leading-relaxed">
            Browse verified maternity hospitals, high-risk obstetrics centres, and neonatal care units. Choosing or updating a hospital is completely optional and strictly private from employers.
          </p>
        </div>

        {preferredFacilityName && (
          <div className="p-4 rounded-2xl bg-[#E8F0F8]/70 border border-[#7696B8]/40 text-xs shrink-0 max-w-xs space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#46617E] flex items-center gap-1">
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
          <p className="text-[11px] text-[#525666] leading-relaxed">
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
            <Search className="w-4 h-4 text-[#525666] absolute left-3 top-1/2 -translate-y-1/2" />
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

      {/* My Hospital Appointments (Synchronized with Hospital Portal) */}
      <div id="my-appointments-section" className="bg-white rounded-3xl border border-[#E9E4E5] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">My Hospital Appointments</h3>
            <p className="text-xs text-[#525666]">
              Live status synchronized directly with the hospital&apos;s care desk.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchMyAppointments}
            disabled={loadingAppointments}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAppointments ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {myAppointments.length === 0 ? (
          <p className="text-xs text-[#525666]">
            No hospital appointments booked yet. Select any verified hospital below to book an appointment.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myAppointments.map((appt) => (
              <div
                key={appt.id}
                className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#243B5A]">{appt.hospitalName}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30">
                      {appt.status}
                    </span>
                  </div>
                  <div className="text-xs text-[#525666] flex flex-wrap gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#A84F70]" /> {appt.appointmentDate}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#A84F70]" /> {appt.appointmentTime}
                    </span>
                    {appt.doctorName && (
                      <span className="inline-flex items-center gap-1">
                        <Stethoscope className="w-3 h-3 text-teal-600" /> {appt.doctorName}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#525666]">
                    {appt.purpose} • Ref #{String(appt.id).slice(0, 8)}
                  </div>
                </div>
                {!['COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW'].includes(appt.status) && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[#E9E4E5]">
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleTarget(appt);
                        setRescheduleDate(appt.appointmentDate || '');
                        setRescheduleTime(appt.appointmentTime || '');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E9E4E5] bg-white text-[11px] font-bold text-[#243B5A] hover:bg-[#F8E8ED]"
                    >
                      Request Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCancelAppointment(appt.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="w-3 h-3" /> Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hospital Cards Grid */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs space-y-3">
          <RefreshCw className="w-6 h-6 animate-spin text-[#A84F70] mx-auto" />
          <p className="text-xs text-[#525666]">Finding verified hospitals and healthcare facilities...</p>
        </div>
      ) : facilities.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-[#E9E4E5] shadow-xs space-y-3">
          <Building2 className="w-8 h-8 text-[#525666] mx-auto" />
          <h3 className="font-serif text-base font-bold text-[#243B5A]">No Facilities Found</h3>
          <p className="text-xs text-[#525666] max-w-md mx-auto">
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
                className={`p-6 rounded-3xl bg-white border transition-all flex flex-col justify-between shadow-card hover:shadow-lg ${isPreferred ? 'border-[#D58AA0] ring-2 ring-[#D58AA0]/20' : 'border-[#E9E4E5]'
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
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full">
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
                  <div className="space-y-1 text-xs text-[#525666]">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#A84F70] shrink-0 mt-0.5" />
                      <span className="line-clamp-2 leading-tight">{facility.location}</span>
                    </div>
                    {facility.distanceEstimate && (
                      <div className="text-[11px] font-semibold text-[#46617E] pl-5">
                        Approx. {facility.distanceEstimate} away
                      </div>
                    )}
                  </div>

                  {/* Verified Specialties Tags */}
                  <div className="pt-2 border-t border-[#E9E4E5]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#525666] mb-1.5">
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
                    <div className="flex items-center justify-between text-[#525666]">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#46617E]" />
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
                    <button
                      type="button"
                      onClick={() => openBookingModal(facility)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold text-center flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#D58AA0]" />
                      <span>Book Appointment</span>
                    </button>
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
                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${isPreferred
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                        : 'bg-white border border-[#E9E4E5] hover:border-[#D58AA0] text-[#525666] hover:text-[#A84F70]'
                      }`}
                  >
                    {isPreferred ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Selected as Preferred Hospital</span>
                      </>
                    ) : (
                      <>
                        <Heart className="w-3.5 h-3.5 text-[#A84F70]" />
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
                className="text-[#525666] hover:text-[#243B5A]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#525666] text-[10px] uppercase">Address & Location</div>
                <div className="font-medium text-[#243B5A] mt-0.5">{selectedDetailFacility.location}</div>
                {selectedDetailFacility.distanceEstimate && (
                  <div className="text-[11px] text-[#46617E] mt-1">
                    Approx. {selectedDetailFacility.distanceEstimate}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#525666] text-[10px] uppercase">Available Specialties</div>
                <div className="font-medium text-[#243B5A] mt-0.5">{selectedDetailFacility.specialties}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                  <div className="font-bold text-[#525666] text-[10px] uppercase">General Desk</div>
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
                    <ExternalLink className="w-3 h-3 text-[#A84F70]" />
                  </a>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedDetailFacility(null)}
                className="px-4 py-2 text-[#525666] font-bold text-xs"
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
      {/* Book Appointment Modal */}
      {bookingFacility && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  {bookingSuccessResult ? 'Booking Confirmation' : 'Book Appointment'}
                </h3>
                <p className="text-xs text-[#525666]">{bookingFacility.name} • {bookingFacility.city}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBookingFacility(null);
                  setBookingSuccessResult(null);
                }}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                ✕
              </button>
            </div>

            {bookingSuccessResult ? (
              <div className="space-y-4 py-2 animate-fade-in">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-serif text-base font-bold text-emerald-900">
                    Appointment Request Submitted!
                  </h4>
                  <p className="text-xs text-emerald-700">
                    Your appointment has been registered with the hospital and saved to the database.
                  </p>
                </div>

                <div className="bg-[#FFFCFA] rounded-2xl border border-[#E9E4E5] p-4 text-xs space-y-2 text-[#243B5A]">
                  <div className="flex justify-between border-b border-[#E9E4E5] pb-1.5">
                    <span className="text-[#525666]">Appointment ID:</span>
                    <span className="font-mono font-bold text-[#A84F70]">{bookingSuccessResult.id}</span>
                  </div>
                  <div className="flex justify-between border-b border-[#E9E4E5] pb-1.5">
                    <span className="text-[#525666]">Hospital:</span>
                    <span className="font-semibold">{bookingSuccessResult.hospitalName}</span>
                  </div>
                  <div className="flex justify-between border-b border-[#E9E4E5] pb-1.5">
                    <span className="text-[#525666]">Doctor:</span>
                    <span className="font-semibold">{bookingSuccessResult.doctorName}</span>
                  </div>
                  <div className="flex justify-between border-b border-[#E9E4E5] pb-1.5">
                    <span className="text-[#525666]">Date & Time:</span>
                    <span className="font-semibold">{bookingSuccessResult.date} at {bookingSuccessResult.time}</span>
                  </div>
                  <div className="flex justify-between border-b border-[#E9E4E5] pb-1.5">
                    <span className="text-[#525666]">Reason:</span>
                    <span className="font-semibold">{bookingSuccessResult.purpose}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-1.5">
                    <span className="text-[#525666]">Approval Decision:</span>
                    {bookingSuccessResult.approvalType === 'AUTO_APPROVED' ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                        ⚡ Auto-Approved (Dr Available)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                        📋 Pending Manual Review
                      </span>
                    )}
                  </div>
                  {bookingSuccessResult.failureReason && (
                    <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-[11px]">
                      <strong>Review Note:</strong> {bookingSuccessResult.failureReason}
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#525666]">Initial Status:</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                      {bookingSuccessResult.status}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingFacility(null);
                      setBookingSuccessResult(null);
                      const myApptsEl = document.getElementById('my-appointments-section');
                      if (myApptsEl) myApptsEl.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold"
                  >
                    View My Appointments
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookAppointment} className="space-y-4">
                {bookingError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                    {bookingError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Doctor</label>
                    <select
                      value={bookingDoctorStaffId}
                      onChange={(e) => {
                        const docId = e.target.value;
                        setBookingDoctorStaffId(docId);
                        loadDoctorsAndSlots(bookingFacility.id, bookingDate, docId);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                    >
                      <option value="">Any Available Obstetrician</option>
                      {facilityDoctors.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.fullName}{doc.specialization ? ` (${doc.specialization})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Appointment Date</label>
                    <input
                      type="date"
                      required
                      value={bookingDate}
                      min={new Date().toLocaleDateString('en-CA')}
                      onChange={(e) => {
                        const dt = e.target.value;
                        setBookingDate(dt);
                        loadDoctorsAndSlots(bookingFacility.id, dt, bookingDoctorStaffId);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1.5">
                    Available Time Slots {loadingSlots && <Loader2 className="inline w-3 h-3 animate-spin ml-1" />}
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {facilitySlots.map((slot) => (
                      <button
                        key={slot.time}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => setBookingTime(slot.time)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                          !slot.available
                            ? 'bg-slate-100 text-[#525666] border-slate-200 cursor-not-allowed line-through'
                            : bookingTime === slot.time
                              ? 'bg-[#243B5A] text-white border-[#243B5A]'
                              : 'bg-[#FFFCFA] text-[#243B5A] border-[#E9E4E5] hover:border-[#A84F70]'
                        }`}
                      >
                        {slot.time}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Alternative Doctors & Dates (Never Silently Reassigned) */}
                {alternatives && (
                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[#243B5A]">
                        Doctor Schedule & Alternatives
                      </span>
                      <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                        Zero Silent Reassignments
                      </span>
                    </div>

                    {/* Next Available Dates for Selected Doctor */}
                    {alternatives.nextAvailableDates && alternatives.nextAvailableDates.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-[#525666]">
                          Next Open Dates for this Doctor:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {alternatives.nextAvailableDates.map((item: any) => (
                            <button
                              key={item.date}
                              type="button"
                              onClick={() => {
                                setBookingDate(item.date);
                                loadDoctorsAndSlots(bookingFacility.id, item.date, bookingDoctorStaffId);
                              }}
                              className="px-2.5 py-1 rounded-xl bg-white border border-[#E9E4E5] text-[11px] font-semibold text-[#243B5A] hover:border-teal-600 hover:bg-teal-50"
                            >
                              {item.date} ({item.dayOfWeek?.slice(0, 3)} • {item.availableSlotsCount} open)
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Alternative Available Doctors in Hospital */}
                    {alternatives.alternativeDoctors && alternatives.alternativeDoctors.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[#E9E4E5]/60">
                        <span className="text-[11px] font-semibold text-[#525666]">
                          Other Available Doctors on {bookingDate}:
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {alternatives.alternativeDoctors.map((doc: any) => (
                            <button
                              key={doc.doctorId}
                              type="button"
                              onClick={() => {
                                setBookingDoctorStaffId(doc.doctorId);
                                loadDoctorsAndSlots(bookingFacility.id, bookingDate, doc.doctorId);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-white border border-[#E9E4E5] text-[11px] text-left hover:border-teal-600 hover:bg-teal-50"
                            >
                              <div className="font-bold text-[#243B5A]">{doc.doctorName}</div>
                              <div className="text-[10px] text-[#525666]">{doc.specialization || 'Obstetrician'} • {doc.availableSlotsCount} slots open</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Visit Type</label>
                    <select
                      value={bookingVisitType}
                      onChange={(e) => setBookingVisitType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                    >
                      <option value="ANTENATAL_CHECKUP">Antenatal Checkup</option>
                      <option value="ULTRASOUND_SCAN">Ultrasound Scan</option>
                      <option value="NUTRITION_CONSULT">Nutrition Consultation</option>
                      <option value="FOLLOW_UP">Follow-Up Visit</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Reason / Purpose</label>
                    <input
                      type="text"
                      required
                      value={bookingPurpose}
                      onChange={(e) => setBookingPurpose(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="Any symptoms, trimester questions, or special requests..."
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                  />
                </div>

                <div className="pt-2 border-t border-[#E9E4E5] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingFacility(null)}
                    className="px-4 py-2 text-xs font-bold text-[#525666]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-[#A84F70] hover:bg-[#8E3F5C] text-white text-xs font-bold disabled:opacity-50"
                  >
                    {bookingSubmitting ? 'Booking Appointment...' : 'Book Appointment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Patient Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">Request Reschedule</h3>
            <p className="text-xs text-[#525666]">{rescheduleTarget.hospitalName}</p>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">New Date</label>
              <input
                type="date"
                required
                value={rescheduleDate}
                min={new Date().toLocaleDateString('en-CA')}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Preferred Time</label>
              <input
                type="text"
                required
                value={rescheduleTime}
                onChange={(e) => setRescheduleTime(e.target.value)}
                placeholder="e.g. 10:30 AM"
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 text-xs font-bold text-[#525666]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bookingSubmitting}
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold disabled:opacity-50"
              >
                Submit Reschedule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
