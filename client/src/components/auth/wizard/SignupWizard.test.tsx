import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SignupWizard } from './SignupWizard';
import { AuthProvider } from '../../../context/AuthContext';
import api from '../../../services/api';

describe('Complete 5-Step Women Onboarding SignupWizard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. Validates Step 1 mobile OTP flow before creating account and advancing to Step 2', async () => {
    vi.spyOn(api, 'sendOtp').mockResolvedValue({
      message: 'OTP dispatched successfully to +91****3210.',
      phone: '+919876543210',
      maskedPhone: '+91****3210',
      purpose: 'SIGNUP',
      expiresInSeconds: 300,
      provider: 'dev-gateway',
    });
    vi.spyOn(api, 'verifyOtp').mockResolvedValue({
      message: 'Mobile number verified successfully.',
      verified: true,
      phone: '+919876543210',
      otpVerificationToken: 'verified-tok-123',
    });
    vi.spyOn(api, 'registerWithMobile').mockResolvedValue({
      message: 'Account verified and created.',
      token: 'jwt-new-user',
      user: {
        id: 'u-new-1',
        email: '',
        phone: '+919876543210',
        role: 'RETURNER',
        profile: { fullName: 'Ananya Sharma', lifeSituation: 'CAREER_BREAK_RETURN' },
      },
    });
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      isOnboardingCompleted: false,
      selectedNeeds: [],
      dashboardSections: [],
      sidebarItems: [],
    });

    render(
      <AuthProvider>
        <SignupWizard initialStep={1} onCompleted={vi.fn()} />
      </AuthProvider>
    );

    fireEvent.change(screen.getByPlaceholderText(/Ananya Sharma/i), { target: { value: 'Ananya Sharma' } });
    fireEvent.change(screen.getByPlaceholderText(/9876543210/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByPlaceholderText(/Strong password/i), { target: { value: 'StrongPass@123' } });
    fireEvent.change(screen.getByPlaceholderText(/Confirm password/i), { target: { value: 'StrongPass@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Mobile Verification OTP/i }));

    expect(await screen.findByText(/Enter 6-Digit Mobile OTP/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Enter 6-digit OTP/i), { target: { value: '482910' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify OTP & Continue/i }));

    expect(await screen.findByText(/What best describes your current situation/i)).toBeInTheDocument();
  });

  it('2. Walks Steps 2 -> 3 -> 4 -> 5 with 8 situations, 10 needs, preferences, privacy+terms and completes registration', async () => {
    const completeSpy = vi.spyOn(api, 'completeOnboarding').mockResolvedValue({
      isOnboardingCompleted: true,
      lifeSituation: 'PREGNANT',
      selectedNeeds: ['PREGNANCY_MATERNITY', 'GOV_SCHEMES_BENEFITS'],
    });
    const onCompleted = vi.fn();

    render(
      <AuthProvider>
        <SignupWizard initialStep={2} onCompleted={onCompleted} />
      </AuthProvider>
    );

    // Step 2: 8 Life Situations visible with descriptions
    expect(screen.getByText('Currently Pregnant')).toBeInTheDocument();
    expect(screen.getByText(/I am expecting a baby and looking for pregnancy healthcare/i)).toBeInTheDocument();
    expect(screen.getByText('Currently Working')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Currently Pregnant'));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 3: Support Requirements - verify only ONE Mentorship & Community option exists
    expect(await screen.findByText(/What kind of support are you looking for/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Mentorship & Community/i)).toHaveLength(1);
    fireEvent.click(screen.getByText('Pregnancy & Maternity Support'));
    fireEvent.click(screen.getByText('Government Schemes & Benefits'));
    expect(screen.getByText('2 Selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 4: Basic Preferences (Dynamic Location + Manual Entry, Free-text Education, No Preferred Language, Work Preference)
    expect(await screen.findByText(/Current City \/ Location/i)).toBeInTheDocument();
    expect(screen.queryByText(/Preferred Language/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Enter manually/i }));
    fireEvent.change(screen.getByPlaceholderText(/Enter your city, state, and country/i), {
      target: { value: 'Bengaluru, Karnataka, India' },
    });
    fireEvent.change(screen.getByPlaceholderText(/B\.Tech Computer Science/i), {
      target: { value: 'M.Tech Computer Science' },
    });
    fireEvent.click(screen.getByText('Remote'));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 5: Review & Privacy + Terms acceptance
    expect(await screen.findByText(/Consent & Legal Agreements/i)).toBeInTheDocument();
    expect(screen.getByText('Bengaluru, Karnataka, India')).toBeInTheDocument();
    expect(screen.getByText('M.Tech Computer Science')).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);
    fireEvent.click(screen.getByRole('button', { name: /Complete Registration/i }));

    await waitFor(() => {
      expect(completeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          lifeSituation: 'PREGNANT',
          selectedNeeds: ['PREGNANCY_MATERNITY', 'GOV_SCHEMES_BENEFITS'],
          location: 'Bengaluru, Karnataka, India',
          education: 'M.Tech Computer Science',
          workPreference: 'REMOTE',
          privacyAccepted: true,
          termsAccepted: true,
        })
      );
      expect(onCompleted).toHaveBeenCalled();
    });
  });
});
