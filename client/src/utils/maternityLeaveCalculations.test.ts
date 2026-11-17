import { describe, it, expect } from 'vitest';
import {
  calculateMaternityLeaveProgress,
  computeStatutoryEndDate,
  parseDateMidnight,
  formatFriendlyDate,
} from './maternityLeaveCalculations';

describe('Maternity Leave Calculations Engine', () => {
  const FIXED_TODAY = new Date(2026, 10, 17, 0, 0, 0, 0); // 17 Nov 2026

  it('1. Correct progress calculation for an active leave', () => {
    // Started 4 weeks ago: 2026-10-20
    const progress = calculateMaternityLeaveProgress({
      leaveStartDate: '2026-10-20',
      expectedDeliveryDate: '2026-10-18',
      currentDate: FIXED_TODAY,
      statutoryWeeks: 26,
    });

    expect(progress.hasValidStartDate).toBe(true);
    expect(progress.status).toBe('IN_PROGRESS');
    expect(progress.statutoryWeeks).toBe(26);
    expect(progress.statutoryDays).toBe(182);

    // 2026-10-20 to 2026-11-17 = 28 days elapsed + 1 (day 1 inclusive) = 29 days
    expect(progress.elapsedDays).toBe(29);
    expect(progress.completedWeeks).toBe(4);
    expect(progress.completedAdditionalDays).toBe(1);

    // Remaining: 182 - 29 = 153 days
    expect(progress.remainingDays).toBe(153);
    expect(progress.remainingWeeks).toBe(21);
    expect(progress.remainingAdditionalDays).toBe(6);

    // Percentage: 29 / 182 * 100 = 16%
    expect(progress.percentage).toBe(16);
    expect(progress.currentWeekNumber).toBe(5); // In week 5 of 26
  });

  it('2. Handles different leave start dates properly', () => {
    // Started on the exact current day: Day 1
    const progressDay1 = calculateMaternityLeaveProgress({
      leaveStartDate: '2026-11-17',
      currentDate: FIXED_TODAY,
      statutoryWeeks: 26,
    });

    expect(progressDay1.status).toBe('IN_PROGRESS');
    expect(progressDay1.elapsedDays).toBe(1);
    expect(progressDay1.completedWeeks).toBe(0);
    expect(progressDay1.completedAdditionalDays).toBe(1);
    expect(progressDay1.remainingDays).toBe(181);
    expect(progressDay1.percentage).toBe(1);
    expect(progressDay1.currentWeekNumber).toBe(1);
  });

  it('3. Handles missing or empty leave start date gracefully', () => {
    const progressNull = calculateMaternityLeaveProgress({
      leaveStartDate: null,
      currentDate: FIXED_TODAY,
    });

    expect(progressNull.hasValidStartDate).toBe(false);
    expect(progressNull.status).toBe('NO_DATES');
    expect(progressNull.percentage).toBe(0);
    expect(progressNull.elapsedDays).toBe(0);
    expect(progressNull.remainingWeeks).toBe(26);
    expect(progressNull.startDateFormatted).toBeNull();

    const progressEmpty = calculateMaternityLeaveProgress({
      leaveStartDate: '   ',
      currentDate: FIXED_TODAY,
    });
    expect(progressEmpty.status).toBe('NO_DATES');
  });

  it('4. Handles future leave start date without negative progress', () => {
    // Start date 14 days in the future: 2026-12-01
    const progressFuture = calculateMaternityLeaveProgress({
      leaveStartDate: '2026-12-01',
      currentDate: FIXED_TODAY,
      statutoryWeeks: 26,
    });

    expect(progressFuture.hasValidStartDate).toBe(true);
    expect(progressFuture.status).toBe('NOT_STARTED');
    expect(progressFuture.daysUntilStart).toBe(14);
    expect(progressFuture.elapsedDays).toBe(0);
    expect(progressFuture.completedWeeks).toBe(0);
    expect(progressFuture.percentage).toBe(0);
    expect(progressFuture.remainingDays).toBe(182);
    expect(progressFuture.remainingWeeks).toBe(26);
  });

  it('5. Handles completed leave period without exceeding 100%', () => {
    // Started 1 year ago: 2025-11-17
    const progressCompleted = calculateMaternityLeaveProgress({
      leaveStartDate: '2025-11-17',
      currentDate: FIXED_TODAY,
      statutoryWeeks: 26,
    });

    expect(progressCompleted.status).toBe('COMPLETED');
    expect(progressCompleted.percentage).toBe(100);
    expect(progressCompleted.remainingDays).toBe(0);
    expect(progressCompleted.remainingWeeks).toBe(0);
    expect(progressCompleted.remainingAdditionalDays).toBe(0);
    expect(progressCompleted.elapsedDays).toBe(182);
    expect(progressCompleted.completedWeeks).toBe(26);
    expect(progressCompleted.milestones.every((m) => m.status === 'COMPLETED')).toBe(true);
  });

  it('6. Respects custom planned return date if explicitly configured', () => {
    // Custom 12-week entitlement for third child under Maternity Benefit Act
    const customEnd = '2027-01-12'; // 12 weeks = 84 days from 2026-10-20
    const progressCustom = calculateMaternityLeaveProgress({
      leaveStartDate: '2026-10-20',
      expectedReturnDate: customEnd,
      currentDate: FIXED_TODAY,
      statutoryWeeks: 12,
    });

    expect(progressCustom.isCustomReturnDate).toBe(true);
    expect(progressCustom.totalPlannedDays).toBe(84);
    expect(progressCustom.totalPlannedWeeks).toBe(12);
    expect(progressCustom.statutoryWeeks).toBe(12);
  });

  it('7. Milestone status transitions accurately along timeline', () => {
    // At week 8 (Day 56): Phase 1 should be COMPLETED, Phase 2 should be CURRENT
    const day56Ago = new Date(FIXED_TODAY.getTime() - 55 * 24 * 60 * 60 * 1000);
    const startStr = `${day56Ago.getFullYear()}-${String(day56Ago.getMonth() + 1).padStart(2, '0')}-${String(day56Ago.getDate()).padStart(2, '0')}`;

    const progress = calculateMaternityLeaveProgress({
      leaveStartDate: startStr,
      currentDate: FIXED_TODAY,
    });

    expect(progress.currentWeekNumber).toBe(8);
    const phase1 = progress.milestones.find((m) => m.id === 'phase-1');
    const phase2 = progress.milestones.find((m) => m.id === 'phase-2');
    const phase3 = progress.milestones.find((m) => m.id === 'phase-3');

    expect(phase1?.status).toBe('COMPLETED');
    expect(phase2?.status).toBe('CURRENT');
    expect(phase3?.status).toBe('UPCOMING');
  });

  it('8. Helper date formatters handle boundary cases', () => {
    expect(parseDateMidnight(null)).toBeNull();
    expect(parseDateMidnight('invalid-date')).toBeNull();
    expect(formatFriendlyDate(null)).toBeNull();
    expect(computeStatutoryEndDate(null)).toBeNull();

    const endDate = computeStatutoryEndDate('2026-01-01', 26);
    expect(endDate).not.toBeNull();
  });
});
