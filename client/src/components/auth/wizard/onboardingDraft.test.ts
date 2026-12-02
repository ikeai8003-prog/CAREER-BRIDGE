import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearOnboardingDraft, loadOnboardingDraft, saveOnboardingDraft, OnboardingDraft } from './onboardingDraft';

const draft: OnboardingDraft = {
  step: 4, lifeSituation: 'PREGNANT', pregnancyStage: '', expectedDeliveryDate: '', leaveStartDate: '',
  expectedReturnDate: '', selectedNeeds: ['CAREER_GUIDANCE'], location: 'Pune', education: '', workPreference: '', mainGoal: '',
};

describe('onboarding draft', () => {
  beforeEach(() => localStorage.clear());

  it('survives a refresh, per user', () => {
    saveOnboardingDraft('a', draft);
    expect(loadOnboardingDraft('a')).toEqual(draft);
    expect(loadOnboardingDraft('b')).toBeNull();
  });

  it('is removed on completion/logout, after 7 days, and ignores corrupt data', () => {
    saveOnboardingDraft('a', draft);
    clearOnboardingDraft('a');
    expect(loadOnboardingDraft('a')).toBeNull();
    saveOnboardingDraft('a', draft);
    const now = Date.now();
    const spy = vi.spyOn(Date, 'now').mockReturnValue(now + 8 * 24 * 3600 * 1000);
    expect(loadOnboardingDraft('a')).toBeNull();
    spy.mockRestore();
    localStorage.setItem('cb_onboarding_draft_a', '{bad');
    expect(loadOnboardingDraft('a')).toBeNull();
  });
});
