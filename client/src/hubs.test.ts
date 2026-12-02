import { describe, it, expect } from 'vitest';
import { RETURNER_HUBS, MOBILE_HUBS, getHubForTab, visibleTabs, hubOrderFor } from './config/hubs';
import { TAB_TO_PATH } from './services/router';

describe('Unified returner hubs', () => {
  it('every hub tab is an existing route', () => {
    for (const h of RETURNER_HUBS) for (const t of h.tabs) expect(TAB_TO_PATH[t.id], t.id).toBeDefined();
  });
  it('legacy stage routes map into a hub', () => {
    expect(getHubForTab('maternity-postpartum')?.id).toBe('health');
    expect(getHubForTab('returnships')?.id).toBe('career');
    expect(getHubForTab('learning-all')?.id).toBe('learn');
    expect(getHubForTab('dashboard')?.id).toBe('home');
  });
  it('referral tabs only for placed users', () => {
    const career = RETURNER_HUBS.find((h) => h.id === 'career')!;
    expect(visibleTabs(career, false).some((t) => t.placedOnly)).toBe(false);
    expect(visibleTabs(career, true).some((t) => t.id === 'placed-my-referrals')).toBe(true);
  });
  it('pregnant users see health first, career-break users see career first', () => {
    expect(hubOrderFor('PREGNANT')[0]).toBe('health');
    expect(hubOrderFor('CAREER_BREAK_RETURN')[0]).toBe('career');
  });

  it('desktop keeps 6 hubs; phones get 4 with Learn merged into Career', () => {
    expect(RETURNER_HUBS.map((h) => h.id)).toEqual(['home', 'health', 'career', 'learn', 'money', 'assistant']);
    expect(MOBILE_HUBS.map((h) => h.id)).toEqual(['home', 'health', 'career', 'money']);
    expect(getHubForTab('learning', true)?.id).toBe('career');
    expect(getHubForTab('learning', false)?.id).toBe('learn');
  });

  it('each assistant lives inside its module on both layouts', () => {
    for (const mobile of [false, true]) {
      expect(getHubForTab('assistant-report', mobile)?.id).toBe('health');
      expect(getHubForTab('assistant-career', mobile)?.id).toBe('career');
      expect(getHubForTab('assistant-finance', mobile)?.id).toBe('money');   // old link -> Money planner
    }
    expect(getHubForTab('ai')?.id).toBe('career');           // old AI Coach link -> Career Mentor
  });
});
