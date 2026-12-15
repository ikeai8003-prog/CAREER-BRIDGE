import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SignupWizard } from './wizard/SignupWizard';
import { AuthModal } from './AuthModal';
import { AuthProvider } from '../../context/AuthContext';
import api from '../../services/api';

describe('Demo OTP Mode UI (Signup & Login)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. Signup renders DEMO OTP badge, code, message, expiry countdown, and resend action in DEMO mode', async () => {
    vi.spyOn(api, 'sendOtp').mockResolvedValue({
      message: 'Demo Mode: Use the OTP displayed below to verify your mobile number.',
      phone: '+919876543210',
      maskedPhone: '+91****3210',
      purpose: 'SIGNUP',
      expiresInSeconds: 300,
      resendCooldownSeconds: 30,
      provider: 'demo',
      otpMode: 'DEMO',
      demoOtp: '483921',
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

    expect(await screen.findByText('DEMO OTP')).toBeInTheDocument();
    expect(screen.getByTestId('demo-otp-value')).toHaveTextContent('483921');
    expect(
      screen.getByText(/Demo Mode: Use the OTP displayed above to verify your mobile number\./i)
    ).toBeInTheDocument();
    expect(screen.getByTestId('otp-expiry-countdown')).toHaveTextContent(/Expires in 05:00/i);
    expect(screen.getByRole('button', { name: /Resend OTP \(30s\)/i })).toBeDisabled();
  });

  it('2. Signup hides DEMO OTP box when backend operates in SMS mode', async () => {
    vi.spyOn(api, 'sendOtp').mockResolvedValue({
      message: 'OTP dispatched successfully to +91****3210.',
      phone: '+919876543210',
      maskedPhone: '+91****3210',
      purpose: 'SIGNUP',
      expiresInSeconds: 300,
      resendCooldownSeconds: 30,
      provider: 'twilio',
      otpMode: 'SMS',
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
    expect(screen.queryByTestId('demo-otp-box')).not.toBeInTheDocument();
  });

  it('3. Login OTP flow shows DEMO OTP and verifies via backend before completing login', async () => {
    vi.spyOn(api, 'sendOtp').mockResolvedValue({
      message: 'Demo Mode: Use the OTP displayed below to verify your mobile number.',
      phone: '+919876543210',
      maskedPhone: '+91****3210',
      purpose: 'LOGIN',
      expiresInSeconds: 300,
      resendCooldownSeconds: 0,
      provider: 'demo',
      otpMode: 'DEMO',
      demoOtp: '719204',
    });
    const verifySpy = vi.spyOn(api, 'verifyOtp').mockResolvedValue({
      message: 'OTP verified. Sign in successful.',
      verified: true,
      token: 'jwt-otp-login',
      user: {
        id: 'u-otp-1',
        phone: '+919876543210',
        role: 'RETURNER',
        profile: { fullName: 'Priya Menon', lifeSituation: 'CAREER_BREAK_RETURN' },
      },
    });
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      isOnboardingCompleted: true,
      selectedNeeds: ['CAREER_GUIDANCE'],
      dashboardSections: [],
      sidebarItems: [],
    });

    const onSuccess = vi.fn();
    render(
      <AuthProvider>
        <AuthModal isOpen={true} onClose={vi.fn()} initialMode="login" onSuccess={onSuccess} />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Mobile OTP Login/i }));
    fireEvent.change(screen.getByPlaceholderText(/\+91 98765 43210/i), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Login OTP/i }));

    expect(await screen.findByText('DEMO OTP')).toBeInTheDocument();
    expect(screen.getByTestId('demo-otp-value')).toHaveTextContent('719204');

    fireEvent.change(screen.getByPlaceholderText(/Enter 6-digit OTP/i), { target: { value: '719204' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify OTP & Sign In/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('9876543210', '719204', 'LOGIN');
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});
