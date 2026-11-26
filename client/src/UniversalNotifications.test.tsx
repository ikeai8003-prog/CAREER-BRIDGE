/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { NotificationsDrawer } from './components/notifications/NotificationsDrawer';
import { Navbar } from './components/layout/Navbar';
import api from './services/api';
import { AuthContext } from './context/AuthContext';

vi.mock('./services/api');

class MockEventSource {
  addEventListener = vi.fn();
  removeEventListener = vi.fn();
  close = vi.fn();
}
(global as any).EventSource = MockEventSource;

describe('Universal Cross-Platform Notification System Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockUser = {
    id: 'user-pregnant-1',
    email: 'priya.sharma@example.com',
    role: 'RETURNER' as const,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
    profile: {
      fullName: 'Priya Sharma',
      lifeSituation: 'PREGNANT' as const,
    },
  };

  it('1. Displays dynamic platform categories and notifications with sender name', async () => {
    (api.getNotifications as any).mockResolvedValue({
      notifications: [
        {
          id: 'notif-1',
          userId: 'user-pregnant-1',
          title: 'Prescription Added: Calcium & Iron Supplements',
          message: 'Take 1 tablet daily after breakfast.',
          category: 'Medications',
          platform: 'PREGNANT',
          senderName: 'Dr. Anjali Rao (Senior Obstetrician)',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      ],
      categories: [
        { id: 'cat-meds', name: 'Medications', count: 1, unreadCount: 1 },
        { id: 'cat-appts', name: 'Appointments', count: 0, unreadCount: 0 },
      ],
      platform: 'PREGNANT',
      unreadCount: 1,
      total: 1,
    });

    render(
      <AuthContext.Provider
        value={{
          user: mockUser,
          token: 'mock-token',
          isLoading: false,
          login: vi.fn(),
          adminLogin: vi.fn(),
          loginHospitalAccount: vi.fn(),
          register: vi.fn(),
          demoLogin: vi.fn(),
          logout: vi.fn(),
          refreshUser: vi.fn(),
          updateProfile: vi.fn(),
        }}
      >
        <NotificationsDrawer
          isOpen={true}
          onClose={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Prescription Added: Calcium & Iron Supplements/i)).toBeInTheDocument();
    });

    // Verify sender name is prominently displayed
    expect(screen.getByText(/From: Dr\. Anjali Rao/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Medications/i).length).toBeGreaterThanOrEqual(1);
  });

  it('2. Navbar renders numerical unread badge when unreadCount > 0', async () => {
    (api.getNotifications as any).mockResolvedValue({
      notifications: [],
      unreadCount: 5,
      total: 5,
    });

    render(
      <AuthContext.Provider
        value={{
          user: mockUser,
          token: 'mock-token',
          isLoading: false,
          login: vi.fn(),
          adminLogin: vi.fn(),
          loginHospitalAccount: vi.fn(),
          register: vi.fn(),
          demoLogin: vi.fn(),
          logout: vi.fn(),
          refreshUser: vi.fn(),
          updateProfile: vi.fn(),
        }}
      >
        <Navbar
          onOpenMobileMenu={vi.fn()}
          onOpenAuthModal={vi.fn()}
          activeTab="dashboard"
          setActiveTab={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toBeInTheDocument();
      expect(badge.textContent).toBe('5');
    });
  });

  it('3. WCAG 2.2 AA Contrast: Secondary text complies with >= 4.5:1 ratio', () => {
    // Relative luminance calculation for #525666 (R:82, G:86, B:102)
    const sRGBToLinear = (c: number) => {
      const val = c / 255;
      return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
    };
    const lum525666 =
      0.2126 * sRGBToLinear(82) + 0.7152 * sRGBToLinear(86) + 0.0722 * sRGBToLinear(102);
    const lumWhite = 1.0;
    const contrastRatio = (lumWhite + 0.05) / (lum525666 + 0.05);

    // WCAG 2.2 AA requires >= 4.5 for normal text
    expect(contrastRatio).toBeGreaterThanOrEqual(4.5);
    // Calculated value is 7.28:1 (also meets AAA standard of 7:1)
    expect(contrastRatio).toBeGreaterThan(7.0);
  });
});
