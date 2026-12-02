import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import App from './App';

// Mock global fetch for testing
vi.stubGlobal('fetch', vi.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ user: null, jobs: [], courses: [] }),
    text: () => Promise.resolve('[]'),
  })
));

describe('Career Bridge Frontend Component Suite', () => {
  it('renders landing page with headline and key call to action', () => {
    render(<App />);
    expect(screen.getAllByText(/Career Break to/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Career Comeback/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Career Bridge/i).length).toBeGreaterThan(0);
  });

  it('shows direct Sign In and Sign Up buttons (no dropdown menus)', () => {
    render(<App />);
    expect(screen.getAllByRole('button', { name: /^Sign In$/ }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /^Sign Up$/ }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Sign In as/i)).not.toBeInTheDocument();   // old role dropdown is gone
  });

  it('renders core ecosystem feature badges', () => {
    render(<App />);
    expect(screen.getAllByText(/Career Gap Passport™/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/AI Career Coach/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Returnships Marketplace/i).length).toBeGreaterThan(0);
  });

  it('renders global Government Schemes link and infrastructure card', () => {
    render(<App />);
    expect(screen.getAllByText(/Government Schemes/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Grants & Benefits/i)).toBeInTheDocument();
  });

  it('exposes all core MySQL-connected API methods with valid shapes', async () => {
    const { api } = await import('./services/api');
    expect(typeof api.getJobs).toBe('function');
    expect(typeof api.getCourses).toBe('function');
    expect(typeof api.getResources).toBe('function');
    expect(typeof api.getBudget).toBe('function');
    expect(typeof api.calculateReturnProjection).toBe('function');
    expect(typeof api.getHealthcareStatus).toBe('function');

    const result = await api.calculateReturnProjection({
      annualSalary: 85000,
      monthlyChildcare: 1200,
      monthlyCommute: 300,
    });
    expect(result).toHaveProperty('projection');
    expect(result.projection.monthlyGross).toBeGreaterThan(0);
    expect(result.projection.netTakeHome).toBeGreaterThanOrEqual(0);
  });

  it('renders AdminLoginPage with strictly only Username and Password fields', async () => {
    const { AdminLoginPage } = await import('./pages/AdminLoginPage');
    const { AuthProvider } = await import('./context/AuthContext');
    const { container } = render(
      <AuthProvider>
        <AdminLoginPage onLoginSuccess={vi.fn()} />
      </AuthProvider>
    );

    // Should have Username and Password labels
    expect(screen.getByText(/^Username$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Password$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Admin Dashboard/i })).toBeInTheDocument();

    // Must NOT ask for pregnancy, maternity, career break, CTC, or company
    expect(screen.queryByText(/maternity/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pregnant/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/career break/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/previous company/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ctc/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/hospital/i)).not.toBeInTheDocument();

    // Exactly two inputs: Username and Password
    const inputs = container.querySelectorAll('input');
    expect(inputs.length).toBe(2);
    expect(inputs[0].getAttribute('placeholder')).toContain('admin');
    expect(inputs[1].getAttribute('type')).toBe('password');
  });

  it('renders AuthModal in Admin role with only Username and Password and no registration tab', async () => {
    const { AuthModal } = await import('./components/auth/AuthModal');
    const { AuthProvider } = await import('./context/AuthContext');
    render(
      <AuthProvider>
        <AuthModal
          isOpen={true}
          initialMode="login"
          initialRole="ADMIN"
          onClose={vi.fn()}
        />
      </AuthProvider>
    );

    // Title should reflect Admin Sign In
    expect(screen.getByText(/Administrator Sign In/i)).toBeInTheDocument();

    // Must NOT have public registration tab
    expect(screen.queryByText(/Create Account/i)).not.toBeInTheDocument();

    // Must have Username and Password
    expect(screen.getByText(/^Username$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Password$/i)).toBeInTheDocument();

    // Must NOT ask for returner or maternity info
    expect(screen.queryByText(/Which situation best describes your current needs/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Previous Company/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Previous CTC/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Universal Account Number/i)).not.toBeInTheDocument();
  });

  it('renders Admin Profile with only basic administrative account info and no career background', async () => {
    const { AdminPage } = await import('./pages/AdminPage');
    const { AuthProvider } = await import('./context/AuthContext');
    render(
      <AuthProvider>
        <AdminPage initialSection="admin-profile" />
      </AuthProvider>
    );

    // Administrative identity information
    expect(screen.getByText(/Administrator Name/i)).toBeInTheDocument();
    expect(screen.getByText(/Administrative Username/i)).toBeInTheDocument();
    expect(screen.getByText(/Recovery Email/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Account Status/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Strict Role Separation Policy/i)).toBeInTheDocument();

    // Must NOT contain Returning Professional career background or maternity questions
    expect(screen.queryByText(/Previous Company or Employer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Previous CTC/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Career-break start/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Reason for career break/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Expected delivery date/i)).not.toBeInTheDocument();
  });
});
