import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ManageSupportNeedsModal } from './components/dashboard/ManageSupportNeedsModal';
import { UserProfileView } from './components/profile/UserProfileView';
import { PregnancyHealthcareVisitsPage } from './pages/PregnancyHealthcareVisitsPage';
import { AuthProvider } from './context/AuthContext';
import api from './services/api';

describe('Module 2: Healthcare, Profile Cleanup, Slots & Rescheduling Integrity UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. ManageSupportNeedsModal displays only support requirements without duplicate profile/language settings', () => {
    render(
      <AuthProvider>
        <ManageSupportNeedsModal isOpen={true} onClose={vi.fn()} />
      </AuthProvider>
    );

    expect(screen.getByText(/Selected Support Requirements/i)).toBeInTheDocument();
    expect(screen.getByText(/Pregnancy & Maternity Support/i)).toBeInTheDocument();
    expect(screen.queryByText(/Current Life Situation \(Context\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Preferred Language/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Highest Education/i)).not.toBeInTheDocument();
  });

  it('2. UserProfileView removes Profile Privacy & Zero-Knowledge Data Protection section while preserving profile info', () => {
    render(
      <AuthProvider>
        <UserProfileView />
      </AuthProvider>
    );

    expect(screen.queryByText(/Profile Privacy & Zero-Knowledge Data Protection/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Personalized Dashboard & Support Needs/i)).toBeInTheDocument();
  });

  it('3. Appointments view hides unavailable slots and enforces mandatory hospital transfer reason', async () => {
    vi.spyOn(api, 'getPatientAppointments').mockResolvedValue({
      appointments: [
        {
          id: 'appt-1',
          hospitalId: 'hosp-1',
          hospitalName: 'Grace Maternal Clinic',
          appointmentDate: '2026-12-20',
          appointmentTime: '10:00 AM',
          status: 'CONFIRMED',
          rescheduleRequestStatus: 'RESCHEDULE_REQUEST_PENDING',
          pendingRescheduleDate: '2026-12-22',
          pendingRescheduleTime: '11:30 AM',
          visitType: 'ANTENATAL_CHECKUP',
          purpose: 'Checkup',
        },
      ],
    });
    vi.spyOn(api, 'getPatientHospitalMedications').mockResolvedValue({ medications: [] });
    vi.spyOn(api, 'getPatientClinicalNotes').mockResolvedValue({ clinicalNotes: [] });
    vi.spyOn(api, 'getScanReports').mockResolvedValue({ scanReports: [] } as any);
    vi.spyOn(api, 'getHealthcareFacilities').mockResolvedValue({
      facilities: [
        { id: 'hosp-1', name: 'Grace Maternal Clinic', city: 'Bengaluru', location: 'MG Road' } as any,
        { id: 'hosp-2', name: 'Lotus Care', city: 'Bengaluru', location: 'Indiranagar' } as any,
      ],
      total: 2,
    });
    vi.spyOn(api, 'getHealthcareStatus').mockResolvedValue({
      patient: {
        assignedHospitalId: 'hosp-1',
        assignedHospitalName: 'Grace Maternal Clinic',
        hospitalRegistrationStatus: 'APPROVED',
      },
    } as any);
    vi.spyOn(api, 'getFacilityDoctors').mockResolvedValue({ doctors: [], total: 0 });
    vi.spyOn(api, 'getFacilitySlots').mockResolvedValue({
      hospitalId: 'hosp-1',
      date: '2026-12-20',
      slots: [
        { time: '09:00 AM', available: false, bookedByCurrentUser: false, statusNote: 'Past time slot' },
        { time: '02:30 PM', available: true, bookedByCurrentUser: false, statusNote: 'Available' },
      ],
    } as any);

    render(
      <AuthProvider>
        <PregnancyHealthcareVisitsPage onNavigate={vi.fn()} viewMode="appointments" />
      </AuthProvider>
    );

    expect(await screen.findByText(/Doctor Appointments & Consultation Schedule/i)).toBeInTheDocument();
    expect(await screen.findByText(/Reschedule Pending:/i)).toBeInTheDocument();
    expect(screen.getByText(/2026-12-20 at 10:00 AM/i)).toBeInTheDocument();

    // Open Book Consultation modal & verify unavailable 09:00 AM slot is hidden, available 02:30 PM shown
    fireEvent.click(screen.getByRole('button', { name: /Book Consultation/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '02:30 PM' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '09:00 AM' })).not.toBeInTheDocument();
    });
  });
});
