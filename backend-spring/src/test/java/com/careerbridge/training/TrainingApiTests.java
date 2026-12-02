package com.careerbridge.training;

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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "careerbridge.reminders.interval-ms=3600000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TrainingApiTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @MockitoBean TrainingContentClient content;

    private String login(String journey) throws Exception {
        String res = mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\",\"journey\":\"" + journey + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + om.readTree(res).get("token").asText();
    }

    /** n questions whose correct answer is always option 1. */
    private static List<Map<String, Object>> qs(int n) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(Map.of("question", "Q" + i, "options", List.of("a", "b", "c", "d"), "answerIndex", 1, "explanation", "b is right"));
        return out;
    }

    private JsonNode call(String auth, String url, String body) throws Exception {
        return om.readTree(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(url).header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private String answers(int n, int value) { return "{\"answers\":" + Collections.nCopies(n, value) + "}"; }

    @Test
    void learnQuizUnlockAndPassFinalExamWithServerSideGrading() throws Exception {
        when(content.questionSource()).thenReturn("ai_sample");
        when(content.lesson(anyString(), anyString(), anyList(), anyString())).thenReturn(new HashMap<>(Map.of("title", "Test design",
                "sections", List.of(Map.of("heading", "Why", "body", "Because"), Map.of("heading", "How", "body", "Like this")))));
        when(content.questions(anyString(), anyString(), anyList(), eq(5))).thenReturn(qs(5));
        when(content.questions(anyString(), anyString(), anyList(), eq(10))).thenReturn(qs(10));
        String a = login("CAREER_BREAK"), b = login("PREGNANT");

        JsonNode path = call(a, "/api/training/paths", "{\"title\":\"QA from scratch\",\"targetRole\":\"QA Tester\",\"modules\":["
                + "{\"title\":\"Testing basics\",\"objectives\":[\"What testing is\",\"Test levels\"]},"
                + "{\"title\":\"Test cases\",\"objectives\":[\"Write a test case\",\"Edge cases\"]},"
                + "{\"title\":\"Bug reports\",\"objectives\":[\"Severity\",\"Steps to reproduce\"]}]}").get("path");
        String pathId = path.get("id").asText();
        String m1 = path.get("modules").get(0).get("id").asText(), m2 = path.get("modules").get(1).get("id").asText();
        if (!"AVAILABLE".equals(path.get("modules").get(0).get("status").asText())) throw new AssertionError("first module should be open");

        // locked module and other users are refused
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/training/modules/" + m2 + "/quiz").header("Authorization", a)).andExpect(status().isBadRequest());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/training/modules/" + m1 + "/lesson").header("Authorization", b)).andExpect(status().isNotFound());

        call(a, "/api/training/modules/" + m1 + "/lesson", "{}");
        JsonNode quiz = call(a, "/api/training/modules/" + m1 + "/quiz", "{}");
        if (quiz.get("questions").get(0).has("answerIndex")) throw new AssertionError("answer key must not be sent to the app");

        // fail (all wrong), then pass with a new attempt; next module unlocks
        JsonNode fail = call(a, "/api/training/attempts/" + quiz.get("attemptId").asText() + "/submit", answers(5, 0));
        if (fail.get("passed").asBoolean()) throw new AssertionError("all wrong must fail");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/training/attempts/" + quiz.get("attemptId").asText() + "/submit")
                .header("Authorization", a).contentType(MediaType.APPLICATION_JSON).content(answers(5, 1))).andExpect(status().isBadRequest());   // one submit per attempt
        for (int i = 0; i < 3; i++) {
            String mid = om.readTree(mvc.perform(get("/api/training/paths").header("Authorization", a)).andReturn().getResponse().getContentAsString())
                    .get("paths").get(0).get("modules").get(i).get("id").asText();
            JsonNode q = call(a, "/api/training/modules/" + mid + "/quiz", "{}");
            JsonNode r = call(a, "/api/training/attempts/" + q.get("attemptId").asText() + "/submit", answers(5, 1));
            if (!r.get("passed").asBoolean() || r.get("score").asInt() != 5) throw new AssertionError("all right must pass");
        }

        JsonNode exam = call(a, "/api/training/paths/" + pathId + "/final-exam", "{}");
        JsonNode result = call(a, "/api/training/attempts/" + exam.get("attemptId").asText() + "/submit",
                "{\"answers\":[1,1,1,1,1,1,1,0,0,0]}");   // 7/10 = 70% passes
        if (!result.get("passed").asBoolean()) throw new AssertionError("70% must pass");
        mvc.perform(get("/api/training/paths").header("Authorization", a))
                .andExpect(jsonPath("$.paths[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.paths[0].finalScore").value(7));
    }
}
