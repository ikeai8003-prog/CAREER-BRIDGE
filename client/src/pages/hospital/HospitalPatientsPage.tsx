import React, { useEffect, useState } from 'react';
import {
  Users,
  Search,
  ShieldCheck,
  Calendar,
  FileText,
  Phone,
  Mail,
  Baby,
  AlertCircle,
  Lock,
  Loader2,
  Droplets,
  HeartPulse,
  X,
} from 'lucide-react';
import api from '../../services/api';

interface AuthorizedPatientSummary {
  patientUserId: string;
  patientRecordId?: string;
  fullName: string;
  email: string;
  phone?: string;
  accessSource: string;
  consentStatus: string;
  shareMedicalRecords: boolean;
  sharePregnancyTimeline: boolean;
  grantedAt: string;
  gestationalWeeks?: number;
  trimester?: string;
  expectedDueDate?: string;
  bloodGroup?: string;
  adherenceScore?: number;
  scanReportsCount?: number;
}

interface PatientDetailResponse {
  access: any;
  patient: any;
  appointmentHistory: any[];
  medicalDocuments: any[];
  documentsRestricted: boolean;
}

export const HospitalPatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<AuthorizedPatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [trimester, setTrimester] = useState('ALL');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PatientDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadPatients = async (searchVal = search, triVal = trimester) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHospitalPatients({
        search: searchVal.trim() || undefined,
        trimester: triVal !== 'ALL' ? triVal : undefined,
      });
      setPatients(res.patients || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load authorized patients.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, [trimester]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadPatients(search, trimester);
  };

  const openPatientDetail = async (patientUserId: string) => {
    setSelectedUserId(patientUserId);
    setDetailLoading(true);
    try {
      const res = await api.getHospitalPatientDetail(patientUserId);
      setDetail(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load patient clinical record.');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Consent-Protected Clinical Registry</span>
            </div>
            <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Patient Management
            </h1>
            <p className="text-sm text-[#777985] mt-1">
              Showing only expectant mothers who booked an appointment or explicitly authorized your hospital.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#777985]">Authorized Patients</p>
              <p className="text-xl font-bold text-[#243B5A]">{patients.length}</p>
            </div>
          </div>
        </div>

        {/* Search & Filter */}
        <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777985] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by patient name, email, phone, or blood group..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-sm text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
            />
          </div>
          <select
            value={trimester}
            onChange={(e) => setTrimester(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-sm font-medium text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
          >
            <option value="ALL">All Trimesters</option>
            <option value="First">First Trimester</option>
            <option value="Second">Second Trimester</option>
            <option value="Third">Third Trimester</option>
          </select>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Content Grid */}
      <div className={`grid grid-cols-1 ${selectedUserId ? 'lg:grid-cols-12' : ''} gap-6`}>
        <div className={selectedUserId ? 'lg:col-span-7' : ''}>
          {loading ? (
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
              <p className="text-sm text-[#777985]">Loading authorized patient roster...</p>
            </div>
          ) : patients.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto mb-3">
                <Users className="w-7 h-7" />
              </div>
              <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Authorized Patients Yet</h3>
              <p className="text-sm text-[#777985] max-w-md mx-auto mt-1.5">
                Patients appear here only after they book an appointment with your hospital or grant explicit access from the Pregnant Women Portal.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {patients.map((p) => {
                const isSelected = selectedUserId === p.patientUserId;
                return (
                  <button
                    key={p.patientUserId}
                    type="button"
                    onClick={() => openPatientDetail(p.patientUserId)}
                    className={`w-full text-left bg-white rounded-2xl border p-5 transition-all hover:shadow-sm ${
                      isSelected ? 'border-[#243B5A] ring-2 ring-[#243B5A]/15' : 'border-[#E9E4E5]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h3 className="font-bold text-base text-[#243B5A]">{p.fullName}</h3>
                          {p.trimester && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                              {p.trimester}
                            </span>
                          )}
                          {p.gestationalWeeks != null && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold">
                              Week {p.gestationalWeeks}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#777985]">
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5" /> {p.email}
                          </span>
                          {p.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5" /> {p.phone}
                            </span>
                          )}
                          {p.bloodGroup && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#243B5A]">
                              <Droplets className="w-3.5 h-3.5 text-rose-500" /> {p.bloodGroup}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                          <ShieldCheck className="w-3 h-3" /> {p.accessSource.replace('_', ' ')}
                        </span>
                        <span className="text-[11px] text-[#777985]">
                          {p.scanReportsCount ?? 0} shared document(s)
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Patient Detail Panel */}
        {selectedUserId && (
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs sticky top-6">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E9E4E5]">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                    Authorized Patient Chart
                  </p>
                  <h2 className="font-playfair text-xl font-bold text-[#243B5A] mt-0.5">
                    {detail?.patient?.fullName || 'Loading...'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserId(null);
                    setDetail(null);
                  }}
                  className="p-1.5 rounded-lg text-[#777985] hover:bg-[#FFFCFA] hover:text-[#243B5A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailLoading ? (
                <div className="py-12 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto mb-2" />
                  <p className="text-xs text-[#777985]">Loading clinical summary...</p>
                </div>
              ) : detail ? (
                <div className="mt-4 space-y-5 text-sm">
                  {/* Pregnancy Summary */}
                  <div className="rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] p-4 space-y-2.5">
                    <div className="flex items-center gap-2 font-bold text-[#243B5A]">
                      <Baby className="w-4 h-4 text-[#A84F70]" />
                      <span>Pregnancy Overview</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-[#777985]">Gestational Age</p>
                        <p className="font-bold text-[#243B5A]">
                          {detail.patient.gestationalWeeks != null ? `Week ${detail.patient.gestationalWeeks}` : 'Restricted / Not set'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#777985]">Trimester</p>
                        <p className="font-bold text-[#243B5A]">{detail.patient.trimester || '—'}</p>
                      </div>
                      <div>
                        <p className="text-[#777985]">Expected Due Date</p>
                        <p className="font-bold text-[#243B5A]">{detail.patient.expectedDueDate || '—'}</p>
                      </div>
                      <div>
                        <p className="text-[#777985]">Blood Group</p>
                        <p className="font-bold text-[#243B5A]">{detail.patient.bloodGroup || '—'}</p>
                      </div>
                    </div>
                    {(detail.patient.allergies || detail.patient.medicalHistory) && (
                      <div className="pt-2 border-t border-[#E9E4E5] text-xs space-y-1">
                        {detail.patient.allergies && (
                          <p><span className="font-bold text-[#243B5A]">Allergies:</span> {detail.patient.allergies}</p>
                        )}
                        {detail.patient.medicalHistory && (
                          <p><span className="font-bold text-[#243B5A]">History:</span> {detail.patient.medicalHistory}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Appointment History */}
                  <div className="rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] p-4 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-[#243B5A]">
                      <Calendar className="w-4 h-4 text-[#243B5A]" />
                      <span>Appointment History</span>
                    </div>
                    {detail.appointmentHistory.length === 0 ? (
                      <p className="text-xs text-[#777985]">No scheduled appointments recorded yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {detail.appointmentHistory.map((appt, idx) => (
                          <div key={idx} className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs space-y-1">
                            <p className="font-bold text-[#243B5A]">{appt.hospitalName || 'Hospital Registration'}</p>
                            {appt.hospitalUHID && <p className="text-[#777985]">UHID: {appt.hospitalUHID}</p>}
                            {appt.assignedDoctor && <p className="text-[#777985]">Doctor: {appt.assignedDoctor}</p>}
                            {appt.nextAppointment && (
                              <p className="text-teal-700 font-semibold">
                                Next Visit: {appt.nextAppointment.date} at {appt.nextAppointment.time} ({appt.nextAppointment.purpose})
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Medical Documents */}
                  <div className="rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] p-4 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-[#243B5A]">
                      <FileText className="w-4 h-4 text-teal-600" />
                      <span>Authorized Medical Documents</span>
                    </div>
                    {detail.documentsRestricted ? (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>Patient has restricted access to medical scan documents.</span>
                      </div>
                    ) : detail.medicalDocuments.length === 0 ? (
                      <p className="text-xs text-[#777985]">No scan or lab documents uploaded yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {detail.medicalDocuments.map((doc: any) => (
                          <div key={doc.id} className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#243B5A]">{doc.title}</span>
                              <span className="px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A] font-bold">
                                Week {doc.gestationalWeek}
                              </span>
                            </div>
                            <p className="text-[#777985]">
                              {doc.scanType} • {doc.scanDate} • {doc.hospitalName}
                            </p>
                            {doc.impression && (
                              <p className="text-[#243B5A] flex items-start gap-1 pt-0.5">
                                <HeartPulse className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                                <span>{doc.impression}</span>
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

