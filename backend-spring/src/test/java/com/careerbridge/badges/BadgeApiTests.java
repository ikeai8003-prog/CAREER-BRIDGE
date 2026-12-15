package com.careerbridge.badges;

import com.careerbridge.training.TrainingContentClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.*;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"careerbridge.reminders.interval-ms=3600000", "careerbridge.badge.secret=test-badge-secret-1234567890"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BadgeApiTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired PassportBadgeRepository badges;
    @MockitoBean TrainingContentClient content;

    private JsonNode call(String auth, String url, String body) throws Exception {
        var req = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(url).contentType(MediaType.APPLICATION_JSON).content(body);
        if (auth != null) req.header("Authorization", auth);
        return om.readTree(mvc.perform(req).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    @Test
    void badgeOnlyAfterPassingAndVerifiesPubliclyAndDetectsTampering() throws Exception {
        List<Map<String, Object>> qs = new ArrayList<>();
        for (int i = 0; i < 10; i++) qs.add(Map.of("question", "Q" + i, "options", List.of("a", "b", "c", "d"), "answerIndex", 0, "explanation", ""));
        when(content.questionSource()).thenReturn("ai_sample");
        when(content.questions(anyString(), anyString(), anyList(), anyInt())).thenAnswer(inv -> qs.subList(0, (int) inv.getArgument(3)));
        String auth = "Bearer " + call(null, "/api/auth/demo-login", "{\"role\":\"RETURNER\",\"journey\":\"CAREER_BREAK\"}").get("token").asText();

        // not job-ready yet: no badge
        mvc.perform(get("/api/passport/journey").header("Authorization", auth)).andExpect(jsonPath("$.jobReady").value(false));
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/passport/badge").header("Authorization", auth))
                .andExpect(status().isBadRequest());

        JsonNode path = call(auth, "/api/training/paths", "{\"title\":\"QA\",\"targetRole\":\"QA Tester\",\"modules\":["
                + "{\"title\":\"A\",\"objectives\":[\"x\",\"y\"]},{\"title\":\"B\",\"objectives\":[\"x\",\"y\"]},{\"title\":\"C\",\"objectives\":[\"x\",\"y\"]}]}").get("path");
        for (int i = 0; i < 3; i++) {
            String mid = om.readTree(mvc.perform(get("/api/training/paths").header("Authorization", auth)).andReturn().getResponse().getContentAsString())
                    .get("paths").get(0).get("modules").get(i).get("id").asText();
            JsonNode q = call(auth, "/api/training/modules/" + mid + "/quiz", "{}");
            call(auth, "/api/training/attempts/" + q.get("attemptId").asText() + "/submit", "{\"answers\":[0,0,0,0,0]}");
        }
        JsonNode exam = call(auth, "/api/training/paths/" + path.get("id").asText() + "/final-exam", "{}");
        call(auth, "/api/training/attempts/" + exam.get("attemptId").asText() + "/submit", "{\"answers\":[0,0,0,0,0,0,0,0,0,0]}");

        mvc.perform(get("/api/passport/journey").header("Authorization", auth))
                .andExpect(jsonPath("$.jobReady").value(true))
                .andExpect(jsonPath("$.checklist.modulesCompleted").value(3))
                .andExpect(jsonPath("$.events[?(@.type=='EXAM')]").isNotEmpty());
        JsonNode badge = call(auth, "/api/passport/badge", "{}").get("badge");
        String id = badge.get("id").asText();
        if (!call(auth, "/api/passport/badge", "{}").get("badge").get("id").asText().equals(id)) throw new AssertionError("one badge per passed path");

        // public verification without signing in
        mvc.perform(get("/api/public/badges/" + id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.payload.targetRole").value("QA Tester"))
                .andExpect(jsonPath("$.payload.finalScore").value(10));

        // tampering with the stored badge breaks the signature
        PassportBadge b = badges.findById(id).orElseThrow();
        b.setPayloadJson(b.getPayloadJson().replace("\"finalScore\":10", "\"finalScore\":99"));
        badges.save(b);
        mvc.perform(get("/api/public/badges/" + id)).andExpect(jsonPath("$.valid").value(false));
    }
}
