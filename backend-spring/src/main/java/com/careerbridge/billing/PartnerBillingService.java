package com.careerbridge.billing;

import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HospitalAppointment;
import com.careerbridge.healthcare.HospitalStaffRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Partner pricing + commission ledger for hospital bookings.
 * Model: the woman pays the hospital a discounted partner price (never charged by CareerBridge);
 * the hospital owes CareerBridge a commission on each confirmed booking.
 * Rates come from configuration (careerbridge.billing.*), not code.
 */
@Service
public class PartnerBillingService {

    public static final String EVENT_BOOKING_CONFIRMED = "HOSPITAL_BOOKING_CONFIRMED";
    public static final String EVENT_REGISTRATION_CONFIRMED = "HOSPITAL_REGISTRATION_CONFIRMED";
    private static final Logger log = LoggerFactory.getLogger(PartnerBillingService.class);

    private final BillableEventRepository events;
    private final HospitalStaffRepository staff;
    private final double discountPct;
    private final double commissionPct;
    private final double flatFee;
    private final double registrationFee;

    public PartnerBillingService(BillableEventRepository events, HospitalStaffRepository staff,
                                 @Value("${careerbridge.billing.partner-discount-pct:10}") double discountPct,
                                 @Value("${careerbridge.billing.hospital-commission-pct:8}") double commissionPct,
                                 @Value("${careerbridge.billing.flat-booking-commission:100}") double flatFee,
                                 @Value("${careerbridge.billing.registration-commission:250}") double registrationFee) {
        this.events = events;
        this.staff = staff;
        this.discountPct = discountPct;
        this.commissionPct = commissionPct;
        this.flatFee = flatFee;
        this.registrationFee = registrationFee;
    }

    /** "₹1,100" / "INR 900" / "800" -> 1100.0 ; null if no number. */
    static Double parseFee(String raw) {
        if (raw == null) return null;
        String digits = raw.replaceAll("[^0-9.]", "");
        if (digits.isEmpty() || digits.equals(".")) return null;
        try { return Double.parseDouble(digits); } catch (NumberFormatException e) { return null; }
    }

    private static double round2(double v) { return Math.round(v * 100.0) / 100.0; }

    /** Partner price shown to the woman before booking. */
    public Map<String, Object> quote(String doctorStaffId) {
        Double fee = doctorStaffId == null ? null : staff.findById(doctorStaffId).map(s -> parseFee(s.getConsultationFee())).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("currency", "INR");
        m.put("discountPct", discountPct);
        m.put("standardFee", fee);
        m.put("partnerFee", fee == null ? null : round2(fee * (1 - discountPct / 100.0)));
        m.put("saving", fee == null ? null : round2(fee * discountPct / 100.0));
        m.put("chargedByCareerBridge", 0);
        return m;
    }

    /**
     * Record the commission for a confirmed booking. Idempotent (one event per appointment).
     * Runs in its own transaction and never breaks the booking flow if billing fails.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordBookingConfirmed(HospitalAppointment appt, HealthcareFacility facility) {
        try {
            if (events.findByEventTypeAndReferenceId(EVENT_BOOKING_CONFIRMED, appt.getId()).isPresent()) return;
            Double fee = appt.getDoctorStaffId() == null ? null
                    : staff.findById(appt.getDoctorStaffId()).map(s -> parseFee(s.getConsultationFee())).orElse(null);
            BillableEvent e = new BillableEvent();
            e.setPartnerType("HOSPITAL");
            e.setPartnerId(facility.getId());
            e.setPartnerName(facility.getName());
            e.setEventType(EVENT_BOOKING_CONFIRMED);
            e.setReferenceId(appt.getId());
            e.setUserId(appt.getPatientUserId());
            e.setGrossFee(fee);
            e.setUserDiscountPct(discountPct);
            e.setCommissionPct(fee == null ? 0.0 : commissionPct);
            if (fee != null) {
                double partnerFee = fee * (1 - discountPct / 100.0);
                e.setUserSaving(round2(fee - partnerFee));
                e.setCommissionAmount(round2(partnerFee * commissionPct / 100.0));
            } else {
                e.setUserSaving(null);
                e.setCommissionAmount(flatFee);          // fee unknown -> flat booking commission
            }
            events.save(e);
        } catch (Exception ex) {
            log.warn("Billing event for appointment {} not recorded: {}", appt.getId(), ex.getMessage());
        }
    }

    /** Flat commission when a hospital approves a woman's registration (one per hospital + woman). */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordRegistrationConfirmed(HealthcareFacility facility, String patientUserId) {
        String ref = facility.getId() + ":" + patientUserId;
        try {
            if (events.findByEventTypeAndReferenceId(EVENT_REGISTRATION_CONFIRMED, ref).isPresent()) return;
            BillableEvent e = new BillableEvent();
            e.setPartnerType("HOSPITAL");
            e.setPartnerId(facility.getId());
            e.setPartnerName(facility.getName());
            e.setEventType(EVENT_REGISTRATION_CONFIRMED);
            e.setReferenceId(ref);
            e.setUserId(patientUserId);
            e.setUserDiscountPct(0.0);
            e.setCommissionPct(0.0);
            e.setCommissionAmount(registrationFee);
            events.save(e);
        } catch (Exception ex) {
            log.warn("Registration billing event for {} not recorded: {}", ref, ex.getMessage());
        }
    }

    public Map<String, Object> ledgerSummary() {
        var all = events.findAllByOrderByCreatedAtDesc();
        Map<String, Map<String, Object>> byPartner = new LinkedHashMap<>();
        double total = 0;
        double saved = 0;
        for (BillableEvent e : all) {
            total += e.getCommissionAmount();
            saved += e.getUserSaving() == null ? 0 : e.getUserSaving();
            var p = byPartner.computeIfAbsent(e.getPartnerId(), k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("partnerId", e.getPartnerId());
                m.put("partnerName", e.getPartnerName());
                m.put("events", 0);
                m.put("commission", 0.0);
                return m;
            });
            p.put("events", (int) p.get("events") + 1);
            p.put("commission", round2((double) p.get("commission") + e.getCommissionAmount()));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalCommission", round2(total));
        out.put("totalWomenSaved", round2(saved));
        out.put("currency", "INR");
        out.put("byPartner", byPartner.values());
        out.put("events", all.stream().limit(200).toList());
        return out;
    }
}
