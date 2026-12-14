package com.careerbridge.readiness;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "careerbridge.reminders.interval-ms=3600000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReadinessApiTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired ReadinessAssessmentRepository repo;
    @MockitoBean ReadinessAgentClient agent;

    private String login(String journey) throws Exception {
        String res = mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\",\"journey\":\"" + journey + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + om.readTree(res).get("token").asText();
    }

    private JsonNode call(String auth, MockHttpServletRequestBuilder req, String body, int expected) throws Exception {
        return om.readTree(mvc.perform(req.header("Authorization", auth).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expected)).andReturn().getResponse().getContentAsString());
    }

    /** 4 choice questions on SQL (key = 1) and one written question on Testing. */
    private void fakeAgent() {
        List<Map<String, Object>> qs = new ArrayList<>();
        for (int i = 0; i < 4; i++) qs.add(Map.of("type", "single", "skill", "SQL", "marks", 1, "question", "Q" + i,
                "options", List.of("a", "b", "c", "d"), "answerIndex", 1, "explanation", "b is right"));
        qs.add(Map.of("type", "written", "skill", "Testing", "marks", 4, "question", "W", "modelAnswer", "secret model",
                "rubric", List.of(Map.of("criterion", "secret point", "keywords", List.of("bug")))));
        when(agent.generate(anyString(), anyString(), anyString())).thenReturn(Map.of("questions", qs, "skills", List.of(
                Map.of("name", "SQL", "objectives", List.of("x", "y")), Map.of("name", "Testing", "objectives", List.of("x", "y")))));
        when(agent.grade(anyString(), anyMap(), anyString())).thenReturn(Map.of("marks", 2.0, "maxMarks", 4, "gradedBy", "agent",
                "flags", List.of(), "feedback", "Good start.", "points", List.of(Map.of("criterion", "secret point", "level", "partial"))));
    }

    @Test
    void startResumeSubmitAndScoreReadiness() throws Exception {
        fakeAgent();
        String a = login("CAREER_BREAK"), b = login("PREGNANT");
        mvc.perform(get("/api/readiness")).andExpect(status().is4xxClientError());
        call(a, post("/api/readiness"), "{\"targetRole\":\"\"}", 400);

        JsonNode paper = call(a, post("/api/readiness"), "{\"targetRole\":\"QA Tester\",\"level\":\"Beginner\"}", 200);
        String id = paper.get("id").asText(), sent = paper.toString();
        assertFalse(sent.contains("answerIndex") || sent.contains("secret") || sent.contains("b is right"), "answer key must not be sent");
        call(b, get("/api/readiness/" + id), "", 404);
        call(b, post("/api/readiness/" + id + "/submit"), "{\"answers\":[]}", 404);

        call(a, put("/api/readiness/" + id + "/answers"), "{\"answers\":[1,null,null,null,\"draft\"]}", 200);
        JsonNode open = call(a, post("/api/readiness"), "{\"targetRole\":\"Other\"}", 200);   // resumes, does not start a second one
        assertEquals(id, open.get("id").asText());
        assertEquals("draft", open.get("answers").get(4).asText());

        JsonNode r = call(a, post("/api/readiness/" + id + "/submit"), "{\"answers\":[1,1,1,0,\"I report the bug\"]}", 200);
        assertEquals(63, r.get("score").asInt());   // (3 + 2) / 8
        assertEquals("ALMOST_READY", r.get("band").asText());
        assertEquals("Testing", r.get("skills").get(0).get("name").asText());   // weakest first
        assertTrue(r.get("skills").get(0).get("gap").asBoolean());
        assertEquals(75, r.get("skills").get(1).get("percent").asInt());
        assertTrue(r.get("integrity").isNull());   // practice mode has no integrity score
        JsonNode again = call(a, post("/api/readiness/" + id + "/submit"), "{\"answers\":[1,1,1,1,\"x\"]}", 200);
        assertEquals(63, again.get("score").asInt());   // graded once
        assertEquals(id, call(a, get("/api/readiness"), "", 200).get("history").get(0).get("id").asText());
    }

    @Test
    void strictModesCountViolationsAndEndTheExam() throws Exception {
        fakeAgent();
        String p = login("PLACED");
        call(p, post("/api/readiness"), "{\"targetRole\":\"QA\",\"mode\":\"VERIFIED\"}", 400);   // consent needed
        JsonNode paper = call(p, post("/api/readiness"), "{\"targetRole\":\"QA\",\"mode\":\"VERIFIED\",\"consent\":true}", 200);
        String url = "/api/readiness/" + paper.get("id").asText();
        call(p, post(url + "/events"), "{\"type\":\"page_reload\"}", 400);
        call(p, post(url + "/events"), "{\"type\":\"anything\"}", 400);
        JsonNode face = call(p, post(url + "/events"), "{\"type\":\"face_missing\",\"durationMs\":5000}", 200);
        assertEquals(0, face.get("violations").asInt());   // camera detection is flag only
        assertEquals(1, call(p, post(url + "/events"), "{\"type\":\"tab_switch\"}", 200).get("violations").asInt());
        assertEquals(2, call(p, post("/api/readiness"), "{}", 200).get("violations").asInt());   // reopening counts as a reload
        JsonNode last = call(p, post(url + "/events"), "{\"type\":\"fullscreen_exit\",\"answers\":[1,1,0,0,\"mine\"]}", 200);
        assertTrue(last.get("ended").asBoolean());
        JsonNode r = call(p, post(url + "/submit"), "{\"answers\":[1,1,1,1,\"after the end\"]}", 200);
        assertEquals("VIOLATIONS", r.get("endReason").asText());
        assertEquals(50, r.get("score").asInt());          // answers saved with the last event: (2 + 2) / 8
        assertEquals(67, r.get("integrity").asInt());      // 100 - 8 - 10 - 5 - 10
        assertEquals(4, r.get("events").size());

        mvc.perform(get("/api/admin/readiness").header("Authorization", p)).andExpect(status().isForbidden());
        String res = mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andReturn().getResponse().getContentAsString();
        JsonNode list = call("Bearer " + om.readTree(res).get("token").asText(), get("/api/admin/readiness"), "", 200).get("assessments");
        assertEquals(67, list.get(0).get("integrity").asInt());
        assertFalse(list.toString().contains("mine"), "admins do not see her answers");
    }

    @Test
    void codingQuestionsGetMoreTimeAndAreScoredByTheAgent() throws Exception {
        fakeAgent();
        Map<String, Object> code = new HashMap<>(Map.of("type", "code", "language", "Python", "skill", "Coding", "marks", 4, "question", "Add",
                "starterCode", "def add(a, b):", "examples", List.of(Map.of("input", "1, 2", "output", "3")), "modelAnswer", "secret solution"));
        code.put("rubric", List.of(Map.of("criterion", "secret point", "keywords", List.of("return"))));
        when(agent.generate(anyString(), anyString(), anyString())).thenReturn(Map.of("questions", Collections.nCopies(4, code),
                "skills", List.of(Map.of("name", "Coding", "objectives", List.of("x", "y")))));
        String h = login("CHILDCARE");
        JsonNode paper = call(h, post("/api/readiness"), "{\"targetRole\":\"Python Developer\"}", 200);
        assertTrue(paper.get("secondsLeft").asInt() > 20 * 60);
        assertEquals("def add(a, b):", paper.get("questions").get(0).get("starterCode").asText());
        assertFalse(paper.toString().contains("secret"));
        JsonNode r = call(h, post("/api/readiness/" + paper.get("id").asText() + "/submit"), "{\"answers\":[\"return a + b\",\"\",\"\",\"\"]}", 200);
        assertEquals(50, r.get("score").asInt());
        assertEquals("return a + b", r.get("review").get(0).get("answer").asText());
        assertEquals("Python", r.get("review").get(0).get("language").asText());
    }

    @Test
    void lateAnswersAreIgnoredAndSavedOnesGraded() throws Exception {
        fakeAgent();
        String c = login("MATERNITY_LEAVE");
        String id = call(c, post("/api/readiness"), "{\"targetRole\":\"QA Tester\"}", 200).get("id").asText();
        call(c, put("/api/readiness/" + id + "/answers"), "{\"answers\":[1,0,0,0,\"\"]}", 200);
        ReadinessAssessment a = repo.findById(id).orElseThrow();
        a.setDeadlineAt(Instant.now().minusSeconds(60));
        repo.save(a);
        JsonNode r = call(c, post("/api/readiness/" + id + "/submit"), "{\"answers\":[1,1,1,1,\"late\"]}", 200);
        assertEquals(38, r.get("score").asInt());   // saved: 1 + agent's 2 = 3 / 8
    }
}
