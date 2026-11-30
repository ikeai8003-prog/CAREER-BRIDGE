/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { SchemeCard } from './components/schemes/SchemeCard';
import { SchemeDetailsPage } from './pages/SchemeDetailsPage';
import { GovernmentScheme } from './types';
import api from './services/api';

const MOCK_SCHEME_ONLINE: GovernmentScheme = {
  id: 'scheme-pmmvy',
  name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
  shortName: 'PMMVY',
  description: 'Direct cash incentive of ₹5,000 to ₹6,000 for pregnant women and lactating mothers.',
  category: 'MATERNITY_BENEFITS',
  level: 'CENTRAL',
  ministry: 'Ministry of Women and Child Development',
  benefitAmount: '₹5,000 – ₹6,000 Direct Cash Benefit',
  benefitType: 'Direct Benefit Transfer',
  targetAudience: 'Pregnant Women',
  breakDurationAllowed: 'Any',
  tags: ['Maternity', 'Cash Transfer'],
  keyBenefits: [
    '₹5,000 in two direct DBT installments for first child',
    'Additional ₹6,000 for second girl child',
  ],
  eligibilityCriteria: [
    'Pregnant women and lactating mothers aged 19 and older',
    'Must register pregnancy at Anganwadi Centre or approved health facility',
  ],
  requiredDocuments: [
    'Mother-Child Protection (MCP) Card',
    'Aadhaar Card of mother and husband',
    'Bank passbook linked to Aadhaar',
  ],
  applicationSteps: [
    'Visit the official portal at pmmvy.wcd.gov.in',
    'Login with registered mobile number',
    'Submit Form 1A along with MCP card details',
  ],
  applicationInstructions: [
    'Visit the official portal at pmmvy.wcd.gov.in',
    'Login with registered mobile number',
    'Submit Form 1A along with MCP card details',
  ],
  officialUrl: 'https://wcd.nic.in/schemes/pradhan-mantri-matru-vandana-yojana',
  applicationUrl: 'https://pmmvy.wcd.gov.in',
  officialSource: 'Ministry of Women & Child Development (wcd.nic.in)',
  lastVerifiedDate: '2026-11-20',
  applicationAvailable: true,
  applicationStatus: 'NOT_APPLIED',
  isCentral: true,
};

const MOCK_SCHEME_OFFLINE: GovernmentScheme = {
  id: 'scheme-maternity-act',
  name: 'Maternity Benefit (Amendment) Act 2017',
  shortName: 'Maternity Act 2017',
  description: 'Statutory mandate guaranteeing 26 weeks paid leave with 100% average daily wage.',
  category: 'LEGAL_RIGHTS',
  level: 'CENTRAL',
  ministry: 'Ministry of Labour and Employment',
  benefitAmount: '26 Weeks Paid Leave (100% Wage)',
  benefitType: 'Statutory Mandate',
  targetAudience: 'Maternity Leave Women',
  breakDurationAllowed: 'Any',
  tags: ['Maternity', 'Legal Rights'],
  keyBenefits: [
    '26 weeks paid leave at 100% average daily wage',
    'Mandatory crèche facility for firms with 50+ staff',
  ],
  eligibilityCriteria: [
    'Employed for at least 80 days in the 12 months prior to delivery',
  ],
  requiredDocuments: [
    'Doctor medical certificate confirming pregnancy',
    'Form D formal notice submitted to employer',
  ],
  applicationSteps: [
    'Submit Form D to your employer HR department',
  ],
  applicationInstructions: [
    'Submit Form D to your employer HR department',
  ],
  officialUrl: 'https://labour.gov.in/women-labour-cell',
  applicationUrl: null,
  officialSource: 'Ministry of Labour & Employment (labour.gov.in)',
  lastVerifiedDate: '2026-11-20',
  applicationAvailable: false,
  applicationStatus: 'NOT_APPLIED',
  isCentral: true,
};

describe('CareerBridge Scheme Redirection & Application Tracking Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.open = vi.fn();
  });

  it('1. SchemeCard renders all required scheme details, badges, and verified metadata', () => {
    const handleViewDetails = vi.fn();

    render(
      <SchemeCard
        scheme={MOCK_SCHEME_ONLINE}
        onViewDetails={handleViewDetails}
      />
    );

    // Scheme Name & Category
    expect(screen.getByText(/Pradhan Mantri Matru Vandana Yojana/i)).toBeInTheDocument();
    expect(screen.getByText(/Maternity Benefits/i)).toBeInTheDocument();

    // Short description
    expect(screen.getByText(/Direct cash incentive of ₹5,000/i)).toBeInTheDocument();

    // Benefits & Eligibility
    expect(screen.getByText(/₹5,000 – ₹6,000 Direct Cash Benefit/i)).toBeInTheDocument();
    expect(screen.getByText(/Direct Benefit Transfer/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Pregnant women and lactating mothers/i).length).toBeGreaterThanOrEqual(1);

    // Required Documents
    expect(screen.getByText(/Mother-Child Protection/i)).toBeInTheDocument();

    // Official Source & Last Verified Date
    expect(screen.getByText(/Ministry of Women & Child Development/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified: 2026-11-20/i)).toBeInTheDocument();

    // Application Status
    expect(screen.getByText(/Not Applied/i)).toBeInTheDocument();
  });

  it('2. View Details button navigates to dedicated internal scheme details page', () => {
    const handleViewDetails = vi.fn();

    render(
      <SchemeCard
        scheme={MOCK_SCHEME_ONLINE}
        onViewDetails={handleViewDetails}
      />
    );

    const viewDetailsBtn = screen.getByRole('button', { name: /View Details/i });
    fireEvent.click(viewDetailsBtn);

    expect(handleViewDetails).toHaveBeenCalledTimes(1);
    expect(handleViewDetails).toHaveBeenCalledWith('scheme-pmmvy');
  });

  it('3. Apply Now redirects to verified official portal in a new tab without auto-marking as Applied', async () => {
    const handleViewDetails = vi.fn();
    const handleStatusChange = vi.fn();

    const recordSpy = vi.spyOn(api, 'recordSchemeApplyClick').mockResolvedValue({
      success: true,
      schemeId: 'scheme-pmmvy',
      status: 'NOT_APPLIED',
      applicationUrl: 'https://pmmvy.wcd.gov.in',
    } as any);

    render(
      <SchemeCard
        scheme={MOCK_SCHEME_ONLINE}
        onViewDetails={handleViewDetails}
        onStatusChange={handleStatusChange}
      />
    );

    const applyBtn = screen.getByRole('button', { name: /Apply Now/i });
    fireEvent.click(applyBtn);

    await waitFor(() => {
      // Confirmed record API called
      expect(recordSpy).toHaveBeenCalledWith('scheme-pmmvy');
      // Confirmed external window opened in new tab with security attributes
      expect(window.open).toHaveBeenCalledWith('https://pmmvy.wcd.gov.in', '_blank', 'noopener,noreferrer');
      // Status remains Not Applied (user must explicitly mark as Applied)
      expect(screen.getByText(/Not Applied/i)).toBeInTheDocument();
    });
  });

  it('4. If application URL is unavailable, Apply Now is disabled with "Application link currently unavailable"', () => {
    const handleViewDetails = vi.fn();

    render(
      <SchemeCard
        scheme={MOCK_SCHEME_OFFLINE}
        onViewDetails={handleViewDetails}
      />
    );

    const disabledBtn = screen.getByRole('button', { name: /Application link currently unavailable/i });
    expect(disabledBtn).toBeInTheDocument();
    expect(disabledBtn).toBeDisabled();

    // Clicking does not call window.open
    fireEvent.click(disabledBtn);
    expect(window.open).not.toHaveBeenCalled();
  });

  it('5. Official Website button opens the verified informational URL in a new tab', () => {
    const handleViewDetails = vi.fn();

    render(
      <SchemeCard
        scheme={MOCK_SCHEME_ONLINE}
        onViewDetails={handleViewDetails}
      />
    );

    const officialBtn = screen.getByRole('button', { name: /Official Info/i });
    fireEvent.click(officialBtn);

    expect(window.open).toHaveBeenCalledWith(
      'https://wcd.nic.in/schemes/pradhan-mantri-matru-vandana-yojana',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('6. SchemeDetailsPage loads scheme details and allows user to update application status to APPLIED/APPROVED', async () => {
    vi.spyOn(api, 'getSchemeById').mockResolvedValue(MOCK_SCHEME_ONLINE as any);
    const updateSpy = vi.spyOn(api, 'updateSchemeApplicationStatus').mockResolvedValue({
      success: true,
      schemeId: 'scheme-pmmvy',
      status: 'APPLIED',
      notes: 'Applied via portal with MCP',
    } as any);

    render(
      <SchemeDetailsPage
        schemeId="scheme-pmmvy"
        onNavigate={vi.fn()}
      />
    );

    // Wait for scheme to load
    await waitFor(() => {
      expect(screen.getByText(/Pradhan Mantri Matru Vandana Yojana/i)).toBeInTheDocument();
      expect(screen.getByText(/Apply Now on Official Portal/i)).toBeInTheDocument();
      expect(screen.getByText(/Required Documents Checklist/i)).toBeInTheDocument();
      expect(screen.getByText(/Step-by-Step Application Instructions/i)).toBeInTheDocument();
    });

    // Update status to APPLIED
    const appliedBtn = screen.getByRole('button', { name: /^APPLIED$/i });
    fireEvent.click(appliedBtn);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('scheme-pmmvy', 'APPLIED', expect.any(String), expect.any(String));
      expect(screen.getByText(/Application status updated to APPLIED/i)).toBeInTheDocument();
    });
  });
});
