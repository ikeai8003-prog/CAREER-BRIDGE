/**
 * Maternity Leave Date & Dynamic Progress Calculation Utility
 * Compliant with Maternity Benefit (Amendment) Act 2017 standards
 */

export interface MaternityLeaveInput {
  leaveStartDate?: string | null;
  expectedReturnDate?: string | null;
  expectedDeliveryDate?: string | null;
  statutoryWeeks?: number;
  currentDate?: Date | string;
}

export interface MaternityLeaveMilestone {
  id: string;
  title: string;
  subtitle: string;
  weekRange: string;
  startWeek: number;
  endWeek: number;
  status: 'COMPLETED' | 'CURRENT' | 'UPCOMING';
  description: string;
  actionTab?: string;
  actionLabel?: string;
}

export interface MaternityLeaveProgress {
  hasValidStartDate: boolean;
  startDateFormatted: string | null;
  returnDateFormatted: string | null;
  deliveryDateFormatted: string | null;
  statutoryWeeks: number;
  statutoryDays: number;
  totalPlannedDays: number;
  totalPlannedWeeks: number;
  elapsedDays: number;
  remainingDays: number;
  completedWeeks: number;
  completedAdditionalDays: number;
  remainingWeeks: number;
  remainingAdditionalDays: number;
  currentWeekNumber: number;
  percentage: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_DATES';
  daysUntilStart: number;
  milestones: MaternityLeaveMilestone[];
  isCustomReturnDate: boolean;
  statutoryEndDateFormatted: string | null;
}

/**
 * Parses YYYY-MM-DD or ISO string into a local midnight Date object
 */
export function parseDateMidnight(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  // Handle YYYY-MM-DD directly
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const d = new Date(year, month, day, 0, 0, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

/**
 * Formats a Date to a friendly readable string (e.g., "14 Oct 2026")
 */
export function formatFriendlyDate(date: Date | null): string | null {
  if (!date) return null;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Computes statutory end date given a start date and weeks (default 26 weeks)
 */
export function computeStatutoryEndDate(startDateStr?: string | null, weeks = 26): Date | null {
  const start = parseDateMidnight(startDateStr);
  if (!start) return null;
  const end = new Date(start.getTime());
  end.setDate(end.getDate() + weeks * 7);
  return end;
}

/**
 * Calculates accurate maternity leave timeline progress
 */
export function calculateMaternityLeaveProgress(input: MaternityLeaveInput): MaternityLeaveProgress {
  const statutoryWeeks = input.statutoryWeeks && input.statutoryWeeks > 0 ? input.statutoryWeeks : 26;
  const statutoryDays = statutoryWeeks * 7;

  const now = input.currentDate
    ? (input.currentDate instanceof Date ? input.currentDate : parseDateMidnight(input.currentDate) || new Date())
    : new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  const startDate = parseDateMidnight(input.leaveStartDate);
  const returnDate = parseDateMidnight(input.expectedReturnDate);
  const deliveryDate = parseDateMidnight(input.expectedDeliveryDate);

  const statutoryEnd = startDate ? computeStatutoryEndDate(input.leaveStartDate, statutoryWeeks) : null;
  const statutoryEndDateFormatted = formatFriendlyDate(statutoryEnd);

  // If no valid leave start date is provided
  if (!startDate) {
    return {
      hasValidStartDate: false,
      startDateFormatted: null,
      returnDateFormatted: formatFriendlyDate(returnDate),
      deliveryDateFormatted: formatFriendlyDate(deliveryDate),
      statutoryWeeks,
      statutoryDays,
      totalPlannedDays: statutoryDays,
      totalPlannedWeeks: statutoryWeeks,
      elapsedDays: 0,
      remainingDays: statutoryDays,
      completedWeeks: 0,
      completedAdditionalDays: 0,
      remainingWeeks: statutoryWeeks,
      remainingAdditionalDays: 0,
      currentWeekNumber: 0,
      percentage: 0,
      status: 'NO_DATES',
      daysUntilStart: 0,
      milestones: generateMilestones(0, 'NO_DATES', statutoryWeeks),
      isCustomReturnDate: Boolean(returnDate),
      statutoryEndDateFormatted: null,
    };
  }

  const startDateFormatted = formatFriendlyDate(startDate);
  const returnDateFormatted = formatFriendlyDate(returnDate);
  const deliveryDateFormatted = formatFriendlyDate(deliveryDate);

  // Determine total planned duration in days
  let totalPlannedDays = statutoryDays;
  let isCustomReturnDate = false;

  if (returnDate && returnDate.getTime() > startDate.getTime()) {
    const diffMs = returnDate.getTime() - startDate.getTime();
    totalPlannedDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
    isCustomReturnDate = true;
  }

  const totalPlannedWeeks = Math.max(1, Math.round(totalPlannedDays / 7));

  // Future leave case
  if (startDate.getTime() > today.getTime()) {
    const msUntil = startDate.getTime() - today.getTime();
    const daysUntilStart = Math.ceil(msUntil / (1000 * 60 * 60 * 24));

    return {
      hasValidStartDate: true,
      startDateFormatted,
      returnDateFormatted,
      deliveryDateFormatted,
      statutoryWeeks,
      statutoryDays,
      totalPlannedDays,
      totalPlannedWeeks,
      elapsedDays: 0,
      remainingDays: totalPlannedDays,
      completedWeeks: 0,
      completedAdditionalDays: 0,
      remainingWeeks: totalPlannedWeeks,
      remainingAdditionalDays: totalPlannedDays % 7,
      currentWeekNumber: 0,
      percentage: 0,
      status: 'NOT_STARTED',
      daysUntilStart,
      milestones: generateMilestones(0, 'NOT_STARTED', totalPlannedWeeks),
      isCustomReturnDate,
      statutoryEndDateFormatted,
    };
  }

  // Active or completed leave
  const diffFromStartMs = today.getTime() - startDate.getTime();
  // Start date counts as Day 1 of leave
  const rawElapsedDays = Math.floor(diffFromStartMs / (1000 * 60 * 60 * 24)) + 1;

  if (rawElapsedDays >= totalPlannedDays) {
    // Completed leave
    const elapsedDays = totalPlannedDays;
    const completedWeeks = totalPlannedWeeks;

    return {
      hasValidStartDate: true,
      startDateFormatted,
      returnDateFormatted,
      deliveryDateFormatted,
      statutoryWeeks,
      statutoryDays,
      totalPlannedDays,
      totalPlannedWeeks,
      elapsedDays,
      remainingDays: 0,
      completedWeeks,
      completedAdditionalDays: 0,
      remainingWeeks: 0,
      remainingAdditionalDays: 0,
      currentWeekNumber: totalPlannedWeeks,
      percentage: 100,
      status: 'COMPLETED',
      daysUntilStart: 0,
      milestones: generateMilestones(totalPlannedWeeks + 1, 'COMPLETED', totalPlannedWeeks),
      isCustomReturnDate,
      statutoryEndDateFormatted,
    };
  }

  // In-progress leave
  const elapsedDays = Math.max(1, rawElapsedDays);
  const remainingDays = Math.max(0, totalPlannedDays - elapsedDays);
  const percentage = Math.min(100, Math.max(0, Math.round((elapsedDays / totalPlannedDays) * 100)));

  const completedWeeks = Math.floor(elapsedDays / 7);
  const completedAdditionalDays = elapsedDays % 7;

  const remainingWeeks = Math.floor(remainingDays / 7);
  const remainingAdditionalDays = remainingDays % 7;

  const currentWeekNumber = Math.min(totalPlannedWeeks, Math.floor((elapsedDays - 1) / 7) + 1);

  return {
    hasValidStartDate: true,
    startDateFormatted,
    returnDateFormatted,
    deliveryDateFormatted,
    statutoryWeeks,
    statutoryDays,
    totalPlannedDays,
    totalPlannedWeeks,
    elapsedDays,
    remainingDays,
    completedWeeks,
    completedAdditionalDays,
    remainingWeeks,
    remainingAdditionalDays,
    currentWeekNumber,
    percentage,
    status: 'IN_PROGRESS',
    daysUntilStart: 0,
    milestones: generateMilestones(currentWeekNumber, 'IN_PROGRESS', totalPlannedWeeks),
    isCustomReturnDate,
    statutoryEndDateFormatted,
  };
}

/**
 * Generates milestone phases dynamically based on current week
 */
function generateMilestones(
  currentWeek: number,
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_DATES',
  totalWeeks: number
): MaternityLeaveMilestone[] {
  const definitions = [
    {
      id: 'phase-1',
      title: 'Postnatal Healing & Newborn Bonding',
      subtitle: 'Early Rest & Maternal Physical Recovery',
      weekRange: 'Weeks 1 – 6',
      startWeek: 1,
      endWeek: 6,
      description: 'Prioritize maternal healing, pelvic recovery, early newborn bonding, and lactation rhythm.',
      actionTab: 'postpartum-recovery',
      actionLabel: 'Recovery Guidance',
    },
    {
      id: 'phase-2',
      title: 'Pediatric Immunization & Feeding Balance',
      subtitle: 'Well-Baby Checkups & Nutrition Routine',
      weekRange: 'Weeks 7 – 12',
      startWeek: 7,
      endWeek: 12,
      description: 'Track mandatory pediatric vaccine milestones, establish baby sleep windows, and sustain parental wellbeing.',
      actionTab: 'infant-care',
      actionLabel: 'Infant Essentials',
    },
    {
      id: 'phase-3',
      title: 'Maternal Wellbeing & Vitality Rebuilding',
      subtitle: 'Mindfulness, Rest Anchors & Gentle Movement',
      weekRange: 'Weeks 13 – 18',
      startWeek: 13,
      endWeek: 18,
      description: 'Strengthen core vitality, emotional health support networks, and postpartum mental wellbeing check-ins.',
      actionTab: 'mental-health',
      actionLabel: 'Mental Wellbeing',
    },
    {
      id: 'phase-4',
      title: 'Childcare & Vetted Creche Shortlisting',
      subtitle: 'Maternity Benefit Act Sec 11A Compliance',
      weekRange: 'Weeks 19 – 22',
      startWeek: 19,
      endWeek: 22,
      description: 'Tour workplace creches or accredited local daycare centers with verified CCTV and nurse supervision.',
      actionTab: 'childcare',
      actionLabel: 'Explore Creches',
    },
    {
      id: 'phase-5',
      title: 'HR Handover & Phased Return Alignment',
      subtitle: 'Flexible Return Schedule & KIT Days',
      weekRange: `Weeks 23 – ${totalWeeks}`,
      startWeek: 23,
      endWeek: totalWeeks,
      description: 'Align with manager and HR on return date, Keep-In-Touch days, flexible hours, and lactation break accommodations.',
      actionTab: 'return-planner',
      actionLabel: 'Return Planner',
    },
  ];

  return definitions.map((m) => {
    let milestoneStatus: 'COMPLETED' | 'CURRENT' | 'UPCOMING';
    if (status === 'COMPLETED') {
      milestoneStatus = 'COMPLETED';
    } else if (status === 'NOT_STARTED' || status === 'NO_DATES') {
      milestoneStatus = 'UPCOMING';
    } else if (currentWeek > m.endWeek) {
      milestoneStatus = 'COMPLETED';
    } else if (currentWeek >= m.startWeek && currentWeek <= m.endWeek) {
      milestoneStatus = 'CURRENT';
    } else {
      milestoneStatus = 'UPCOMING';
    }

    return {
      ...m,
      status: milestoneStatus,
    };
  });
}
