import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from './services/api';
import * as Auth from './context/AuthContext';
import { ProfileCompletionPanel, profileCompletion, sectionFields } from './components/profile/ProfileCompletionPanel';

describe('profile completion', () => {
  it('asks pregnancy fields only for pregnant users', () => {
    expect(sectionFields('PREGNANT').health.map((f) => f.key)).toContain('expectedDeliveryDate');
    expect(sectionFields('CAREER_BREAK_RETURN').health.map((f) => f.key)).not.toContain('expectedDeliveryDate');
  });

  it('computes percent from filled fields and budget', () => {
    const empty = profileCompletion({ lifeSituation: 'CAREER_BREAK_RETURN' }, false);
    expect(empty.percent).toBe(0);
    const career = profileCompletion({ lifeSituation: 'CAREER_BREAK_RETURN', previousRole: 'QA', skills: 'SQL',
      targetRole: 'Analyst', breakDuration: '2y', preferredLocation: 'Pune', childcarePreference: 'Creche' }, true);
    expect(career.percent).toBe(100);
    expect(career.sections.career).toBe(1);
  });
});

describe('ProfileCompletionPanel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('saves the career section through the normal profile API', async () => {
    const refreshUser = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(Auth, 'useAuth').mockReturnValue({ user: { id: 'u1', role: 'RETURNER', profile: { lifeSituation: 'CAREER_BREAK_RETURN' } }, refreshUser } as any);
    vi.spyOn(api, 'getBudget').mockResolvedValue({ budget: null });
    const upd = vi.spyOn(api, 'updateProfile').mockResolvedValue({ profile: {} });
    render(<ProfileCompletionPanel open onClose={() => {}} />);
    fireEvent.change(await screen.findByPlaceholderText('e.g. Data Analyst'), { target: { value: 'Data Analyst' } });
    fireEvent.click(screen.getByText(/Save & continue/));
    await waitFor(() => expect(upd).toHaveBeenCalledWith(expect.objectContaining({ targetRole: 'Data Analyst' })));
    expect(refreshUser).toHaveBeenCalled();
    expect(await screen.findByPlaceholderText('e.g. 60000')).toBeTruthy();   // moved on to Money
  });
});
