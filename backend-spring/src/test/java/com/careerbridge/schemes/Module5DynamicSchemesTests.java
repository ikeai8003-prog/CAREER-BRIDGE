package com.careerbridge.schemes;

import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Module5DynamicSchemesTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ProfileRepository profileRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private ObjectMapper objectMapper;

    private String createToken(String prefix, String role, String stateName, String education) {
        User u = new User();
        u.setId(UUID.randomUUID().toString());
        u.setEmail(prefix + "-" + UUID.randomUUID().toString().substring(0, 6) + "@careerbridge.test");
        u.setPassword(passwordEncoder.encode("StrongPass!123"));
        u.setRole(role);
        u.setStatus("ACTIVE");
        userRepository.save(u);

        Profile p = new Profile();
        p.setId(UUID.randomUUID().toString());
        p.setUserId(u.getId());
        p.setFullName("Test " + prefix);
        p.setLocationState(stateName);
        p.setEducation(education);
        p.setLifeSituation("CAREER_BREAK");
        profileRepository.save(p);

        return jwtService.generateToken(u.getId(), u.getEmail(), role, "PUBLIC");
    }

    @Test
    void adminCrudAuditAndAuthoritativeDynamicEligibilityFlow() throws Exception {
        String adminToken = createToken("sch-admin", "ADMIN", "Maharashtra", "M.Tech");
        String candToken = createToken("sch-cand", "RETURNER", "Maharashtra", "B.Tech");

        // 1. Candidate forbidden from /api/admin/schemes
        mockMvc.perform(get("/api/admin/schemes")
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isForbidden());

        // 2. Admin creates dynamic state-restricted scheme
        MvcResult createRes = mockMvc.perform(post("/api/admin/schemes")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Maharashtra Women Tech Comeback Stipend",
                                  "shortName": "MH Women Tech Grant",
                                  "ministry": "Dept of Women & Child Development, MH",
                                  "category": "RESKILLING",
                                  "level": "STATE",
                                  "stateName": "Maharashtra",
                                  "benefitAmount": "₹25,000 Upskilling Voucher",
                                  "benefitType": "Grant",
                                  "validFrom": "2025-01-01",
                                  "validUntil": "2028-12-31",
                                  "officialUrl": "https://maharashtra.gov.in/women-grant",
                                  "rules": {
                                    "stateName": "Maharashtra",
                                    "minAge": 21,
                                    "maxIncomeLakhs": 6.0
                                  },
                                  "questions": [
                                    {"key": "age", "label": "Current Age", "type": "number", "required": true},
                                    {"key": "annualIncomeLakhs", "label": "Household Income (Lakhs)", "type": "number", "required": true}
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheme.status", is("ACTIVE")))
                .andExpect(jsonPath("$.scheme.configVersion", is(1)))
                .andReturn();

        JsonNode created = objectMapper.readTree(createRes.getResponse().getContentAsString());
        String schemeId = created.get("scheme").get("id").asText();

        // 3. Candidate checks eligibility without age/income -> ADDITIONAL_INFORMATION_REQUIRED (note: stateName NOT asked since Profile has Maharashtra!)
        mockMvc.perform(post("/api/schemes/" + schemeId + "/check-eligibility")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligibilityStatus", is("ADDITIONAL_INFORMATION_REQUIRED")))
                .andExpect(jsonPath("$.missingFields", hasSize(2)))
                .andExpect(jsonPath("$.missingFields[*].key", not(hasItem("stateName"))));

        // 4. Candidate provides qualifying age & income -> ELIGIBLE
        mockMvc.perform(post("/api/schemes/" + schemeId + "/check-eligibility")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"age\": 31, \"annualIncomeLakhs\": 4.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligibilityStatus", is("ELIGIBLE")))
                .andExpect(jsonPath("$.matchPercent", is(100)));

        // 5. Candidate fails income ceiling -> NOT_ELIGIBLE
        mockMvc.perform(post("/api/schemes/" + schemeId + "/check-eligibility")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"age\": 31, \"annualIncomeLakhs\": 12.0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligibilityStatus", is("NOT_ELIGIBLE")));

        // 6. Admin expires validity window -> SCHEME_EXPIRED
        mockMvc.perform(put("/api/admin/schemes/" + schemeId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"validUntil\": \"2024-01-01\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheme.configVersion", is(2)));

        mockMvc.perform(post("/api/schemes/" + schemeId + "/check-eligibility")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"age\": 31, \"annualIncomeLakhs\": 4.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligibilityStatus", is("SCHEME_EXPIRED")));

        // 7. Admin deactivates scheme -> SCHEME_INACTIVE and hidden from public GET /api/schemes
        mockMvc.perform(patch("/api/admin/schemes/" + schemeId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"INACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheme.configVersion", is(3)));

        mockMvc.perform(post("/api/schemes/" + schemeId + "/check-eligibility")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"age\": 31, \"annualIncomeLakhs\": 4.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligibilityStatus", is("SCHEME_INACTIVE")));

        mockMvc.perform(get("/api/schemes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.schemes[*].id", not(hasItem(schemeId))));

        // Audit logs recorded all config edits
        mockMvc.perform(get("/api/admin/schemes/" + schemeId + "/audit")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.auditLogs", hasSize(greaterThan(2))));

        // Cleanup via DELETE
        mockMvc.perform(delete("/api/admin/schemes/" + schemeId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }
}
