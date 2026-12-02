import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from './services/api';
import { HealthRecordsPage } from './pages/HealthRecordsPage';

const reminder = { id: 'r1', title: 'Iron tablet', type: 'MEDICINE', repeatRule: 'DAILY', nextDueAt: '2026-12-01T08:30:00Z', active: true };
const report = { id: 'h1', title: 'CBC', reportDate: '2026-11-12', testsJson: JSON.stringify([{ name: 'Haemoglobin', value: '9.6', unit: 'g/dL', reference: '11.5 - 15.5', status: 'LOW' }]), abnormalCount: 1, createdAt: '2026-11-18T00:00:00Z' };

describe('HealthRecordsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists reminders and reports, and pauses a reminder', async () => {
    vi.spyOn(api, 'listReminders').mockResolvedValue({ reminders: [reminder] });
    vi.spyOn(api, 'listHealthReports').mockResolvedValue({ reports: [report] });
    vi.spyOn(api, 'getPatientAppointments').mockResolvedValue({ appointments: [{ id: 'v1', hospitalName: 'City Care', appointmentDate: '2099-01-10', appointmentTime: '10:00 AM', status: 'CONFIRMED' }] });
    const upd = vi.spyOn(api, 'updateReminder').mockResolvedValue({ reminder: { ...reminder, active: false } });
    render(<HealthRecordsPage onNavigate={() => {}} />);
    expect(await screen.findByText('Iron tablet')).toBeTruthy();
    expect(screen.getByText(/Every day/)).toBeTruthy();
    expect(screen.getByText('1 outside range')).toBeTruthy();
    expect(await screen.findByText('City Care')).toBeTruthy();
    fireEvent.click(screen.getByText('CBC'));
    expect(await screen.findByText('Haemoglobin')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Pause reminder'));
    await waitFor(() => expect(upd).toHaveBeenCalledWith('r1', { active: false }));
  });

  it('shows helpful empty states', async () => {
    vi.spyOn(api, 'listReminders').mockResolvedValue({ reminders: [] });
    vi.spyOn(api, 'listHealthReports').mockResolvedValue({ reports: [] });
    vi.spyOn(api, 'getPatientAppointments').mockResolvedValue({ appointments: [] });
    render(<HealthRecordsPage onNavigate={() => {}} />);
    expect(await screen.findByText(/No reminders yet/)).toBeTruthy();
    expect(screen.getByText('No saved reports yet.')).toBeTruthy();
  });
});
