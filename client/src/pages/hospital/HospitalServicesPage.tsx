import React, { useEffect, useState } from 'react';
import {
  Baby,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Ambulance,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const HospitalServicesPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'HOSPITAL_ADMIN' || user?.role === 'ADMIN';

  const [services, setServices] = useState<any[]>([]);
  const [emergencySupport, setEmergencySupport] = useState(true);
  const [ambulanceSupport, setAmbulanceSupport] = useState(true);
  const [specialties, setSpecialties] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newSvc, setNewSvc] = useState({
    name: '',
    category: 'OPD',
    feeRange: '',
    emergencyAvailable: true,
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await api.getHospitalServices();
        setServices(res.services || []);
        setEmergencySupport(Boolean(res.emergencySupport));
        setAmbulanceSupport(Boolean(res.ambulanceSupport));
        setSpecialties(res.specialties || '');
      } catch (err: any) {
        setError(err?.message || 'Unable to load maternity services.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const addService = () => {
    if (!newSvc.name.trim()) return;
    setServices((prev) => [...prev, { id: `svc-${Date.now()}`, ...newSvc }]);
    setNewSvc({ name: '', category: 'OPD', feeRange: '', emergencyAvailable: true });
  };

  const removeService = (id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.updateHospitalServices({
        services,
        emergencySupport,
        ambulanceSupport,
        specialties,
      });
      setSuccess(res.message || 'Maternity services updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save maternity services.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
        <p className="text-sm text-[#777985]">Loading maternity services...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
            Maternity Services
          </h1>
          <p className="text-sm text-[#777985] mt-1">
            Configure maternity care packages, NICU capabilities, emergency availability, and fee ranges.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Emergency & Capabilities */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-4">
        <h2 className="font-playfair text-lg font-bold text-[#243B5A]">Emergency & Clinical Capabilities</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex items-center justify-between p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] cursor-pointer">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[#243B5A]">
              <ShieldAlert className="w-4 h-4 text-rose-600" /> 24x7 Obstetric Emergency Support
            </span>
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={emergencySupport}
              onChange={(e) => setEmergencySupport(e.target.checked)}
              className="w-4 h-4 accent-[#243B5A]"
            />
          </label>
          <label className="flex items-center justify-between p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] cursor-pointer">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[#243B5A]">
              <Ambulance className="w-4 h-4 text-teal-600" /> Maternity Ambulance Dispatch
            </span>
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={ambulanceSupport}
              onChange={(e) => setAmbulanceSupport(e.target.checked)}
              className="w-4 h-4 accent-[#243B5A]"
            />
          </label>
        </div>
        <div>
          <label className="block text-xs font-bold text-[#243B5A] mb-1">Hospital Specialties</label>
          <input
            type="text"
            disabled={!isAdmin}
            value={specialties}
            onChange={(e) => setSpecialties(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-sm text-[#243B5A]"
          />
        </div>
      </div>

      {/* Services List */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-4">
        <h2 className="font-playfair text-lg font-bold text-[#243B5A]">
          Service Offerings & Packages ({services.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {services.map((s) => (
            <div key={s.id} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Baby className="w-4 h-4 text-[#A84F70]" />
                  <h3 className="font-bold text-sm text-[#243B5A]">{s.name}</h3>
                </div>
                <p className="text-xs text-[#777985] mt-1">
                  {s.category} • {s.feeRange || 'Standard Tariff'}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => removeService(s.id)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {isAdmin && (
          <div className="pt-3 border-t border-[#E9E4E5] grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              placeholder="Service name (e.g. Lactation Counseling)"
              value={newSvc.name}
              onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
            />
            <input
              type="text"
              placeholder="Fee range (e.g. ₹1,200)"
              value={newSvc.feeRange}
              onChange={(e) => setNewSvc({ ...newSvc, feeRange: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
            />
            <button
              type="button"
              onClick={addService}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-[#F8E8ED] text-[#A84F70] text-xs font-bold hover:bg-[#F3D8E0]"
            >
              <Plus className="w-3.5 h-3.5" /> Add Service
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

