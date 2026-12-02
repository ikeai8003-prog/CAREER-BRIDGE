import React, { useEffect, useState } from 'react';
import { BadgePercent } from 'lucide-react';
import api from '../../services/api';

interface Quote { standardFee: number | null; partnerFee: number | null; saving: number | null; discountPct: number; chargedByCareerBridge: number }
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

/**
 * Partner network pricing for a hospital booking. The woman pays the hospital a discounted partner fee;
 * CareerBridge never charges her (the hospital pays CareerBridge a commission on confirmed bookings).
 */
export const PartnerPriceBanner: React.FC<{ doctorStaffId?: string }> = ({ doctorStaffId }) => {
  const [q, setQ] = useState<Quote | null>(null);
  useEffect(() => {
    if (!doctorStaffId) { setQ(null); return; }
    let alive = true;
    api.getPartnerPricing(doctorStaffId).then((r) => alive && setQ(r)).catch(() => alive && setQ(null));
    return () => { alive = false; };
  }, [doctorStaffId]);

  if (!q || q.partnerFee == null || q.standardFee == null) return null;
  return (
    <div className="cb-rise flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200" data-testid="partner-price">
      <BadgePercent className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
      <div className="text-xs text-emerald-900">
        <p className="font-semibold">
          CareerBridge partner price: {inr(q.partnerFee)}{' '}
          <span className="line-through text-emerald-700/60 font-normal">{inr(q.standardFee)}</span>{' '}
          · you save {inr(q.saving || 0)} ({q.discountPct}%)
        </p>
        <p className="mt-0.5">Pay the hospital at your visit. CareerBridge never charges you anything.</p>
      </div>
    </div>
  );
};
