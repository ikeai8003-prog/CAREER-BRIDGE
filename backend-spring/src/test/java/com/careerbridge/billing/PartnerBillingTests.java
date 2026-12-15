package com.careerbridge.billing;

import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HospitalAppointment;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PartnerBillingTests {

    @Autowired PartnerBillingService billing;
    @Autowired BillableEventRepository events;
    @Autowired HospitalStaffRepository staffRepo;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    @Test
    void parsesFeeText() {
        assertThat(PartnerBillingService.parseFee("₹1,100")).isEqualTo(1100.0);
        assertThat(PartnerBillingService.parseFee("INR 900")).isEqualTo(900.0);
        assertThat(PartnerBillingService.parseFee("Free consult")).isNull();
        assertThat(PartnerBillingService.parseFee(null)).isNull();
    }

    private HospitalStaff doctor(String fee) {
        HospitalStaff s = new HospitalStaff();
        s.setId("staff-" + System.nanoTime());
        s.setHospitalId("hosp-1");
        s.setUserId("doctor-user-" + System.nanoTime());
        s.setFullName("Dr Test");
        s.setStaffRole("DOCTOR");
        s.setConsultationFee(fee);
        return staffRepo.save(s);
    }

    @Test
    void confirmedBookingRecordsCommissionOnce() {
        HospitalStaff d = doctor("₹1,000");
        HealthcareFacility f = new HealthcareFacility();
        f.setId("hosp-1"); f.setName("Test Hospital");
        HospitalAppointment a = new HospitalAppointment();
        a.setId("appt-" + System.nanoTime()); a.setHospitalId("hosp-1"); a.setPatientUserId("user-1"); a.setDoctorStaffId(d.getId());

        billing.recordBookingConfirmed(a, f);
        billing.recordBookingConfirmed(a, f);   // idempotent

        var ev = events.findByEventTypeAndReferenceId(PartnerBillingService.EVENT_BOOKING_CONFIRMED, a.getId()).orElseThrow();
        assertThat(events.findAll().stream().filter(e -> e.getReferenceId().equals(a.getId())).count()).isEqualTo(1);
        assertThat(ev.getGrossFee()).isEqualTo(1000.0);
        assertThat(ev.getUserSaving()).isEqualTo(100.0);          // 10% partner discount for the woman
        assertThat(ev.getCommissionAmount()).isEqualTo(72.0);     // 8% of the 900 partner fee
        Map<String, Object> q = billing.quote(d.getId());
        assertThat(q.get("partnerFee")).isEqualTo(900.0);
        assertThat(q.get("chargedByCareerBridge")).isEqualTo(0);
    }

    @Test
    void registrationConfirmedRecordsFlatCommissionOnce() {
        HealthcareFacility f = new HealthcareFacility();
        f.setId("hosp-reg"); f.setName("Reg Hospital");
        billing.recordRegistrationConfirmed(f, "woman-1");
        billing.recordRegistrationConfirmed(f, "woman-1");
        var ev = events.findByEventTypeAndReferenceId(PartnerBillingService.EVENT_REGISTRATION_CONFIRMED, "hosp-reg:woman-1").orElseThrow();
        assertThat(ev.getCommissionAmount()).isEqualTo(250.0);
        assertThat(events.findAll().stream().filter(e -> e.getReferenceId().equals("hosp-reg:woman-1")).count()).isEqualTo(1);
    }

    @Test
    void ledgerIsAdminOnly() throws Exception {
        String res = mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"RETURNER\"}"))
                .andReturn().getResponse().getContentAsString();
        String token = "Bearer " + om.readTree(res).get("token").asText();
        mvc.perform(get("/api/admin/partner-billing").header("Authorization", token)).andExpect(status().isForbidden());
        mvc.perform(get("/api/healthcare/partner-pricing").header("Authorization", token)).andExpect(status().isOk())
                .andExpect(jsonPath("$.chargedByCareerBridge").value(0));
        String admin = om.readTree(mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"ADMIN\"}")).andReturn().getResponse().getContentAsString()).get("token").asText();
        mvc.perform(get("/api/admin/partner-billing").header("Authorization", "Bearer " + admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$.currency").value("INR"));
    }
}
