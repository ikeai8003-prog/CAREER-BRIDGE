import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import catalog from '../../backend-spring/src/main/resources/dashboard/default-modules.json';
import { MobileBottomNav, ModuleTabs, OPEN_NOTIFICATIONS_EVENT, bottomTabFor } from './components/layout/HubNav';
import { ModulesPage } from './pages/ModulesPage';
import { ICON_MAP } from './components/dashboard/DynamicSidebar';
import { TAB_TO_PATH } from './services/router';

const all = catalog.modules.map((m) => ({ id: m.route, code: m.code, label: m.label, description: m.description, icon: m.icon, group: m.group }));
const mine = all.filter((m) => ['PREGNANCY', 'CARE', 'PASSPORT'].includes(m.code));
let config: any;
vi.mock('./context/AuthContext', () => ({ useAuth: () => ({ dashboardConfig: config }) }));

describe('Module catalogue', () => {
  it('every module opens a real route, has an icon, and no screen or name appears twice', () => {
    for (const m of all) {
      expect(TAB_TO_PATH[m.id], m.id).toBeDefined();
      expect(ICON_MAP[m.icon], m.icon).toBeDefined();
    }
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.label)).size).toBe(all.length);
  });
});

describe('Simplified navigation', () => {
  afterEach(() => { config = undefined; });

  it('phone bar has five tabs and opens notifications', () => {
    const nav = vi.fn();
    const opened = vi.fn();
    window.addEventListener(OPEN_NOTIFICATIONS_EVENT, opened);
    render(<MobileBottomNav activeTab="dashboard" modules={mine} onNavigate={nav} />);
    expect(screen.getAllByRole('button')).toHaveLength(5);
    fireEvent.click(screen.getByText('Explore'));
    expect(nav).toHaveBeenCalledWith('explore');
    fireEvent.click(screen.getByLabelText('Notifications'));
    expect(opened).toHaveBeenCalledTimes(1);
    window.removeEventListener(OPEN_NOTIFICATIONS_EVENT, opened);
  });

  it('highlights the right tab, including old links', () => {
    expect(bottomTabFor('pregnancy-tracker', mine)).toBe('my-journey');
    expect(bottomTabFor('healthcare-visits', mine)).toBe('my-journey');
    expect(bottomTabFor('jobs', mine)).toBe('explore');
    expect(bottomTabFor('tickets', mine)).toBe('profile');
  });

  it('module tabs show only siblings in the same area', () => {
    render(<ModuleTabs activeTab="resources" modules={mine} onNavigate={vi.fn()} />);
    expect(screen.getByText('My Pregnancy')).toBeTruthy();
    expect(screen.queryByText('Career Gap Passport')).toBeNull();
  });

  it('My Journey shows her modules; Explore shows everything and can be searched', () => {
    config = { modules: mine, allModules: all, situationTitle: 'Currently Pregnant' };
    const { unmount } = render(<ModulesPage mode="journey" onNavigate={vi.fn()} onManageNeeds={vi.fn()} />);
    expect(screen.queryByText('Jobs & Returnships')).toBeNull();
    unmount();
    render(<ModulesPage mode="explore" onNavigate={vi.fn()} onManageNeeds={vi.fn()} />);
    expect(screen.getByText('Jobs & Returnships')).toBeTruthy();
    expect(screen.getAllByText('Yours')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText('Search services'), { target: { value: 'resume' } });
    expect(screen.queryByText('Jobs & Returnships')).toBeNull();
    expect(screen.getByText('Resume Builder')).toBeTruthy();
  });
});
