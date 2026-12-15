package com.careerbridge.community;

import com.careerbridge.admin.AuditLog;
import com.careerbridge.admin.AuditLogRepository;
import com.careerbridge.profiles.Profile;
import com.careerbridge.profiles.ProfileRepository;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MentorshipAndCommunityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProfileRepository profileRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User seedAccount(String email, String role, String fullName, boolean isPlaced) {
        User u = new User();
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("Pass@1234"));
        u.setRole(role);
        u.setStatus("ACTIVE");
        u.setPhoneVerified(true);
        u.setMustChangePassword(false);
        u = userRepository.save(u);

        Profile p = new Profile();
        p.setUserId(u.getId());
        p.setFullName(fullName);
        p.setIsPlaced(isPlaced);
        p.setPlacementVerified(isPlaced);
        if (isPlaced) {
            p.setPlacementEmployer("Aurora Systems");
            p.setPlacementJobTitle("Senior Engineer");
        }
        profileRepository.save(p);
        return u;
    }

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "Pass@1234"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void completeEndToEndDynamicDashboardOptInCommunitiesChatImagesAdminAndMentorship() throws Exception {
        String sfx = String.valueOf(System.nanoTime());
        User admin = seedAccount("admin-mc-" + sfx + "@test.local", "ADMIN", "Admin Elena", false);
        User optedOutUser = seedAccount("optout-" + sfx + "@test.local", "RETURNER", "OptOut Kavita", false);
        User pregUser = seedAccount("preg-" + sfx + "@test.local", "RETURNER", "Ananya Pregnant", false);
        User matUser = seedAccount("mat-" + sfx + "@test.local", "RETURNER", "Meera Maternity", false);
        User placedMentorUser = seedAccount("mentor-" + sfx + "@test.local", "RETURNER", "Priya Alumni", true);

        String adminToken = login(admin.getEmail());
        String optOutToken = login(optedOutUser.getEmail());
        String pregToken = login(pregUser.getEmail());
        String matToken = login(matUser.getEmail());
        String mentorToken = login(placedMentorUser.getEmail());

        // 1. Dynamic Dashboard Opt-in Enforcement (YES vs NO)
        mockMvc.perform(post("/api/onboarding/complete")
                        .header("Authorization", "Bearer " + optOutToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "lifeSituation", "CAREER_BREAK_RETURN",
                                "selectedNeeds", List.of("JOBS_RETURNSHIPS"),
                                "location", "Bengaluru",
                                "privacyAccepted", true,
                                "termsAccepted", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sidebarItems[*].id", not(hasItem("community"))));

        // Opt-out user blocked from communities & mentorship APIs
        mockMvc.perform(get("/api/communities")
                        .header("Authorization", "Bearer " + optOutToken))
                .andExpect(status().isForbidden());

        // Opt-in users select YES for MENTORSHIP_COMMUNITY
        for (String tok : List.of(pregToken, matToken, mentorToken)) {
            mockMvc.perform(post("/api/onboarding/complete")
                            .header("Authorization", "Bearer " + tok)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "lifeSituation", "CURRENTLY_WORKING",
                                    "selectedNeeds", List.of("CAREER_GUIDANCE", "MENTORSHIP_COMMUNITY"),
                                    "location", "Hyderabad",
                                    "privacyAccepted", true,
                                    "termsAccepted", true
                            ))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.sidebarItems[*].id", hasItem("community")));
        }

        // 2. Seeded 8 Communities & Zero Auto-Assignment
        MvcResult dirRes = mockMvc.perform(get("/api/communities")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.communities", hasSize(greaterThanOrEqualTo(8))))
                .andExpect(jsonPath("$.communities[*].name", hasItem("Pregnancy Community")))
                .andExpect(jsonPath("$.communities[*].name", hasItem("Maternity Leave Community")))
                .andExpect(jsonPath("$.communities[*].name", hasItem("Career Comeback Community")))
                .andReturn();

        JsonNode communitiesArr = objectMapper.readTree(dirRes.getResponse().getContentAsString()).get("communities");
        String pregCommId = null;
        String matCommId = null;
        String techCommId = null;
        for (JsonNode c : communitiesArr) {
            // Confirm no community was auto-joined
            if (c.get("isMember").asBoolean()) {
                throw new AssertionError("No community should be auto-joined on onboarding!");
            }
            if ("Pregnancy Community".equals(c.get("name").asText())) pregCommId = c.get("id").asText();
            if ("Maternity Leave Community".equals(c.get("name").asText())) matCommId = c.get("id").asText();
            if ("Women in Technology".equals(c.get("name").asText())) techCommId = c.get("id").asText();
        }

        // 3. Immediate Multi-Community Join without Admin Approval & Cross-Community Chat Isolation
        mockMvc.perform(post("/api/communities/" + pregCommId + "/join")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.community.isMember").value(true));

        mockMvc.perform(post("/api/communities/" + techCommId + "/join")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/communities/" + matCommId + "/join")
                        .header("Authorization", "Bearer " + matToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/communities/" + pregCommId + "/join")
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isOk());

        // Regular community members are STRICTLY READ-ONLY in group chat across communities
        mockMvc.perform(post("/api/communities/" + pregCommId + "/messages")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Regular member trying to send chat message\"}"))
                .andExpect(status().isForbidden());

        byte[] validPngHeader = new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D};
        MockMultipartFile regularMemberChatImg = new MockMultipartFile("files", "member_chat.png", "image/png", validPngHeader);
        mockMvc.perform(multipart("/api/communities/" + pregCommId + "/attachments")
                        .file(regularMemberChatImg)
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isForbidden());

        // ALL attachment uploads (both CHAT and POST) rejected with 403 for regular members
        MockMultipartFile postImg = new MockMultipartFile("files", "post_img.png", "image/png", validPngHeader);
        mockMvc.perform(multipart("/api/communities/" + pregCommId + "/attachments")
                        .file(postImg)
                        .param("target", "POST")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isForbidden());

        // Regular members CANNOT self-select mentor role when joining, and CANNOT create posts; Admin is authorized per RBAC matrix
        mockMvc.perform(post("/api/communities/" + techCommId + "/join")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"MENTOR\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + pregCommId + "/posts")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Member Post\",\"content\":\"Should fail\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/community/posts")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"DISCUSSION\",\"title\":\"Member Highlight\",\"content\":\"Should fail\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + pregCommId + "/posts")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Admin Community Update\",\"content\":\"Admin is authorized per RBAC matrix\"}"))
                .andExpect(status().isCreated());

        // 4. Method 1 Mentor Onboarding (with Company, Languages & Resume Upload) & Verification
        MockMultipartFile resumePdf = new MockMultipartFile(
                "file", "priya_resume.pdf", "application/pdf", "%PDF-1.4\nmentor-resume".getBytes(StandardCharsets.UTF_8)
        );
        MvcResult resumeRes = mockMvc.perform(multipart("/api/mentors/applications/resume")
                        .file(resumePdf)
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode resumeJson = objectMapper.readTree(resumeRes.getResponse().getContentAsString());

        MvcResult mentorAppRes = mockMvc.perform(post("/api/mentors/applications")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "Microsoft India",
                                "currentJobRole", "Principal Engineer",
                                "industry", "Cloud Software",
                                "yearsExperience", 9,
                                "skills", "Java, Architecture, Leadership",
                                "mentorshipAreas", "Career Comeback",
                                "languages", "English, Hindi",
                                "bio", "Helping women return to core engineering roles.",
                                "resumeDocumentKey", resumeJson.get("resumeDocumentKey").asText(),
                                "resumeFilename", resumeJson.get("resumeFilename").asText()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mentorProfile.verificationStatus").value("PENDING"))
                .andExpect(jsonPath("$.mentorProfile.companyName").value("Microsoft India"))
                .andReturn();
        String mentorProfileId = objectMapper.readTree(mentorAppRes.getResponse().getContentAsString())
                .path("mentorProfile").get("id").asText();

        // Pending (unverified) mentor CANNOT post, comment, upload attachments, send group chat messages, or update availability
        mockMvc.perform(post("/api/communities/" + pregCommId + "/posts")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Pending Mentor Post\",\"content\":\"Should fail\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + pregCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Pending mentor message should fail\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/mentors/me/availability")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"availabilityStatus\":\"AVAILABLE\"}"))
                .andExpect(status().isForbidden());

        // Mentor joins Women in Technology community too
        mockMvc.perform(post("/api/communities/" + techCommId + "/join")
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isOk());

        // Admin verifies mentor
        mockMvc.perform(patch("/api/admin/mentors/" + mentorProfileId + "/decision")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"VERIFY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mentorProfile.verificationStatus").value("VERIFIED"));

        // Verified mentor STILL CANNOT post in any community until Admin assigns them explicitly to that community
        mockMvc.perform(post("/api/communities/" + pregCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Unassigned mentor message should fail\"}"))
                .andExpect(status().isForbidden());

        // Admin explicitly assigns mentor to pregCommId ONLY (not techCommId)
        mockMvc.perform(post("/api/admin/communities/" + pregCommId + "/mentors")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("userId", placedMentorUser.getId()))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assignment.userId").value(placedMentorUser.getId()));

        // Verified mentor remains regular read-only MEMBER in techCommId (unassigned community)
        mockMvc.perform(post("/api/communities/" + techCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Cross-community post without assignment must fail\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + techCommId + "/posts")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Cross-community Post\",\"content\":\"Must fail in techCommId\"}"))
                .andExpect(status().isForbidden());

        // Verified mentor: spoofed image executable payload STILL rejected (400 Bad Request)
        MockMultipartFile spoofedExe = new MockMultipartFile(
                "files", "malware.png", "image/png", "MZ\u0090\u0000notanimage".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/communities/" + pregCommId + "/attachments")
                        .file(spoofedExe)
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isBadRequest());

        // Verified mentor uploads private PNG and sends group chat message
        MockMultipartFile validPng = new MockMultipartFile("files", "ultrasound_note.png", "image/png", validPngHeader);
        MvcResult attRes = mockMvc.perform(multipart("/api/communities/" + pregCommId + "/attachments")
                        .file(validPng)
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isCreated())
                .andReturn();
        String attId = objectMapper.readTree(attRes.getResponse().getContentAsString()).path("attachments").get(0).get("id").asText();

        MvcResult msgRes = mockMvc.perform(post("/api/communities/" + pregCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "content", "Mentor update: Welcome expectant moms! Sharing a wellness checklist.",
                                "attachmentIds", List.of(attId)
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message.attachments", hasSize(1)))
                .andReturn();
        String mentorMsgId = objectMapper.readTree(msgRes.getResponse().getContentAsString()).path("message").get("id").asText();

        // Regular member CANNOT react/comment/reply in discussions or chat, yet CAN read posts, messages & fetch private images
        MvcResult mentorPostRes = mockMvc.perform(post("/api/communities/" + pregCommId + "/posts")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "category", "DISCUSSION",
                                "title", "Mentor Announcement: Returnship Prep",
                                "content", "Verified mentors published this weekly roadmap.",
                                "attachmentIds", List.of(attId)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String mentorPostId = objectMapper.readTree(mentorPostRes.getResponse().getContentAsString()).path("post").get("id").asText();

        mockMvc.perform(post("/api/communities/" + pregCommId + "/posts/" + mentorPostId + "/comments")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Mentor guidance reply on post.\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/community/posts")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"COMEBACK_STORY\",\"title\":\"Mentor Highlight Post\",\"content\":\"Shared by active verified mentor.\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/communities/" + pregCommId + "/posts/" + mentorPostId + "/comments")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Member trying to comment\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + pregCommId + "/messages/" + mentorMsgId + "/reactions")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emoji\":\"HEART\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/communities/" + pregCommId + "/posts")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts[*].id", hasItem(mentorPostId)));
        mockMvc.perform(get("/api/communities/" + pregCommId + "/messages")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages[*].id", hasItem(mentorMsgId)));
        mockMvc.perform(get("/api/communities/" + pregCommId + "/attachments/" + attId)
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));

        // Admin moderates/removes post without disturbing user account
        mockMvc.perform(delete("/api/admin/communities/" + pregCommId + "/posts/" + mentorPostId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Non-member CANNOT read messages or images in unjoined communities
        mockMvc.perform(get("/api/communities/" + pregCommId + "/messages")
                        .header("Authorization", "Bearer " + matToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/communities/" + pregCommId + "/attachments/" + attId)
                        .header("Authorization", "Bearer " + matToken))
                .andExpect(status().isForbidden());

        // 5. Admin Dynamic Community Creation (Duplicate Blocked) Automatically Inherits Mentor-Only Chat Rule
        MvcResult createCommRes = mockMvc.perform(post("/api/admin/communities")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "AI Product Builders " + sfx,
                                "description", "Dynamic AI builders circle",
                                "category", "AI & Product",
                                "status", "ACTIVE"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String dynamicCommId = objectMapper.readTree(createCommRes.getResponse().getContentAsString()).path("community").get("id").asText();

        mockMvc.perform(post("/api/admin/communities")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "AI Product Builders " + sfx,
                                "description", "Duplicate",
                                "category", "AI"
                        ))))
                .andExpect(status().isConflict());

        // Users immediately join newly created dynamic community; joining grants MEMBER only; mentor must be explicitly assigned to post
        mockMvc.perform(post("/api/communities/" + dynamicCommId + "/join")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/communities/" + dynamicCommId + "/join")
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/communities/" + dynamicCommId + "/messages")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Member attempt in dynamic community\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + dynamicCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Unassigned mentor cannot post in dynamic community\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/communities/" + dynamicCommId + "/mentors")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("userId", placedMentorUser.getId()))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/communities/" + dynamicCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Mentor guidance in newly created dynamic community\"}"))
                .andExpect(status().isCreated());
        // Admin removes mentor assignment from dynamicCommId -> loses access there, keeps assignment in pregCommId
        mockMvc.perform(delete("/api/admin/communities/" + dynamicCommId + "/mentors/" + placedMentorUser.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/communities/" + dynamicCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Removed mentor should fail\"}"))
                .andExpect(status().isForbidden());

        // 6. Mentorship Requests, Mentor-Only Private Conversations & Private Attachments
        mockMvc.perform(get("/api/mentors?skill=Java")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mentors[*].userId", hasItem(placedMentorUser.getId())));

        MvcResult reqRes = mockMvc.perform(post("/api/mentorship/requests")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "mentorUserId", placedMentorUser.getId(),
                                "reason", "Seeking backend interview guidance after break."
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String reqId = objectMapper.readTree(reqRes.getResponse().getContentAsString()).path("request").get("id").asText();

        mockMvc.perform(patch("/api/mentorship/requests/" + reqId)
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACCEPTED\"}"))
                .andExpect(status().isOk());

        // Mentee CANNOT initiate or send private mentorship messages (403 Forbidden)
        mockMvc.perform(post("/api/mentorship/conversations")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("menteeId", matUser.getId(), "content", "Hi"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/mentorship/requests/" + reqId + "/messages")
                        .header("Authorization", "Bearer " + pregToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Mentee trying to send inside private conversation\"}"))
                .andExpect(status().isForbidden());

        // Verified Mentor uploads private mentorship image & sends private message
        MockMultipartFile privPng = new MockMultipartFile("file", "roadmap.png", "image/png", validPngHeader);
        MvcResult privAttRes = mockMvc.perform(multipart("/api/mentorship/requests/" + reqId + "/attachments")
                        .file(privPng)
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode privAttJson = objectMapper.readTree(privAttRes.getResponse().getContentAsString());

        MvcResult privMsgRes = mockMvc.perform(post("/api/mentorship/requests/" + reqId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "content", "Here is your 6-week Java comeback roadmap!",
                                "attachmentKey", privAttJson.get("attachmentKey").asText(),
                                "attachmentFilename", privAttJson.get("attachmentFilename").asText(),
                                "attachmentMimeType", privAttJson.get("attachmentMimeType").asText(),
                                "attachmentSize", privAttJson.get("attachmentSize").asLong()
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message.hasAttachment").value(true))
                .andReturn();
        String privMsgId = objectMapper.readTree(privMsgRes.getResponse().getContentAsString()).path("message").get("id").asText();

        // Mentee CAN read private mentor message & download private attachment; unrelated user gets 403
        mockMvc.perform(get("/api/mentorship/requests/" + reqId + "/messages")
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canSend").value(false))
                .andExpect(jsonPath("$.messages", hasSize(1)));
        mockMvc.perform(get("/api/mentorship/requests/" + reqId + "/attachments/" + privMsgId)
                        .header("Authorization", "Bearer " + pregToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/mentorship/requests/" + reqId + "/messages")
                        .header("Authorization", "Bearer " + matToken))
                .andExpect(status().isForbidden());

        // 7. Method 2 Admin Direct "Add Mentor" (Immediate Activation, Zero Approval Workflow) + Deactivation
        MvcResult directMentorRes = mockMvc.perform(post("/api/admin/mentors")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", matUser.getId(),
                                "companyName", "Google",
                                "currentJobRole", "Staff UX Researcher",
                                "industry", "Consumer Tech",
                                "yearsExperience", 8,
                                "skills", "UX Research, Accessibility",
                                "mentorshipAreas", "Maternity Return Support",
                                "languages", "English",
                                "bio", "Directly added mentor ready immediately."
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mentor.verificationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.mentor.addedMethod").value("ADMIN_DIRECT"))
                .andExpect(jsonPath("$.mentor.isActive").value(true))
                .andReturn();
        String directMentorId = objectMapper.readTree(directMentorRes.getResponse().getContentAsString()).path("mentor").get("id").asText();

        // Directly-added mentor must still be assigned to matCommId by Admin before posting there
        mockMvc.perform(post("/api/communities/" + matCommId + "/messages")
                        .header("Authorization", "Bearer " + matToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Unassigned direct mentor greeting\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/communities/" + matCommId + "/mentors")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("userId", matUser.getId()))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/communities/" + matCommId + "/messages")
                        .header("Authorization", "Bearer " + matToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Directly-added mentor greeting!\"}"))
                .andExpect(status().isCreated());

        // Admin deactivates & suspends directly-added mentor -> loses mentor post/message/attachment sending while keeping community membership
        mockMvc.perform(patch("/api/admin/mentors/" + directMentorId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SUSPEND\",\"reason\":\"Policy review\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mentor.isActive").value(false))
                .andExpect(jsonPath("$.mentor.verificationStatus").value("SUSPENDED"));
        mockMvc.perform(post("/api/communities/" + matCommId + "/posts")
                        .header("Authorization", "Bearer " + matToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Suspended Mentor Post\",\"content\":\"Should fail while suspended\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/communities/" + matCommId + "/messages")
                        .header("Authorization", "Bearer " + matToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Should fail while inactive\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/communities/" + matCommId + "/messages")
                        .header("Authorization", "Bearer " + matToken))
                .andExpect(status().isOk());

        // 8. Admin Community Removal vs Mentor Revocation Separation
        mockMvc.perform(delete("/api/admin/communities/" + techCommId + "/members/" + placedMentorUser.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/communities/" + techCommId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isForbidden());

        // Mentor verification STILL active even after community removal
        mockMvc.perform(get("/api/mentors/me")
                        .header("Authorization", "Bearer " + mentorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isVerified").value(true));

        // Admin revokes mentor verification -> mentor privileges revoked, user account & other communities unaffected!
        mockMvc.perform(patch("/api/admin/mentors/" + mentorProfileId + "/decision")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"REVOKE\",\"reason\":\"Term ended\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mentorProfile.verificationStatus").value("REVOKED"));

        mockMvc.perform(patch("/api/mentors/me/availability")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"availabilityStatus\":\"BUSY\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/mentorship/requests/" + reqId + "/messages")
                        .header("Authorization", "Bearer " + mentorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Revoked mentor cannot send private messages\"}"))
                .andExpect(status().isForbidden());

        // Audit logs recorded moderation action, forbidden writes & authorized mentor writes
        mockMvc.perform(get("/api/admin/communities/moderation-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logs[*].actionType", hasItem("MEMBER_REMOVED")));

        List<String> auditActions = auditLogRepository.findAll().stream().map(AuditLog::getAction).toList();
        assertTrue(auditActions.contains("COMMUNITY_WRITE_FORBIDDEN"));
        assertTrue(auditActions.contains("COMMUNITY_POST_CREATED"));
        assertTrue(auditActions.contains("COMMUNITY_CHAT_MESSAGE_SENT"));
        assertTrue(auditActions.contains("MENTORSHIP_MESSAGE_SENT"));
    }
}
