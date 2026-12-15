package com.careerbridge.billing;

import com.careerbridge.security.SecurityUtils;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
public class PartnerBillingController {
    private final PartnerBillingService billing;

    public PartnerBillingController(PartnerBillingService billing) { this.billing = billing; }

    /** Partner price for a doctor, shown to the woman before she books (any logged-in user). */
    @GetMapping("/api/healthcare/partner-pricing")
    public Map<String, Object> quote(@RequestParam(value = "doctorStaffId", required = false) String doctorStaffId) {
        SecurityUtils.requireCurrentUser();
        return billing.quote(doctorStaffId);
    }

    /** Commission ledger (ADMIN only: /api/admin/** is restricted in SecurityConfig). */
    @GetMapping("/api/admin/partner-billing")
    public Map<String, Object> ledger() {
        return billing.ledgerSummary();
    }
}
