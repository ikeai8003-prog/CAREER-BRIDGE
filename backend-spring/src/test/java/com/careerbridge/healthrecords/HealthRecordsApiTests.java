package com.careerbridge.healthrecords;

import com.careerbridge.notifications.NotificationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "careerbridge.reminders.interval-ms=3600000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HealthRecordsApiTests {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired ReminderRepository reminders;
    @Autowired ReminderScheduler scheduler;
    @Autowired NotificationRepository notifications;

    private String login(String journey) throws Exception {
        String body = journey == null ? "{\"role\":\"RETURNER\"}" : "{\"role\":\"RETURNER\",\"journey\":\"" + journey + "\"}";
        String res = mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + om.readTree(res).get("token").asText();
    }

    @Test
    void remindersAreValidatedAndScopedToTheUser() throws Exception {
        String a = login(null), b = login("PREGNANT");
        String due = Instant.now().plus(Duration.ofHours(2)).toString();
        String res = mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Iron tablet\",\"type\":\"MEDICINE\",\"repeatRule\":\"DAILY\",\"nextDueAt\":\"" + due + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String id = om.readTree(res).get("reminder").get("id").asText();

        // the same reminder added again is not duplicated
        String again = mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"iron tablet\",\"type\":\"MEDICINE\",\"repeatRule\":\"DAILY\",\"nextDueAt\":\"" + due + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.duplicate").value(true)).andReturn().getResponse().getContentAsString();
        org.junit.jupiter.api.Assertions.assertEquals(id, om.readTree(again).get("reminder").get("id").asText());

        // edit: new title, repeat and time
        String later = Instant.now().plus(Duration.ofDays(1)).toString();
        mvc.perform(patch("/api/reminders/" + id).header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Iron tablet after lunch\",\"repeatRule\":\"WEEKLY\",\"nextDueAt\":\"" + later + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reminder.title").value("Iron tablet after lunch"))
                .andExpect(jsonPath("$.reminder.repeatRule").value("WEEKLY"))
                .andExpect(jsonPath("$.reminder.active").value(true));
        mvc.perform(patch("/api/reminders/" + id).header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nextDueAt\":\"2020-01-01T09:00:00Z\"}")).andExpect(status().isBadRequest());
        mvc.perform(patch("/api/reminders/" + id).header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"  \"}")).andExpect(status().isBadRequest());

        // validation
        mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"x\",\"type\":\"PILL\",\"nextDueAt\":\"" + due + "\"}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"x\",\"nextDueAt\":\"2020-01-01T00:00:00Z\"}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"x\",\"nextDueAt\":\"tomorrow\"}")).andExpect(status().isBadRequest());

        // another user can't see, change or delete it
        mvc.perform(get("/api/reminders").header("Authorization", b)).andExpect(jsonPath("$.reminders[?(@.id=='" + id + "')]").isEmpty());
        mvc.perform(patch("/api/reminders/" + id).header("Authorization", b).contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":false}")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/reminders/" + id).header("Authorization", b)).andExpect(status().isNotFound());

        // owner can pause and delete
        mvc.perform(patch("/api/reminders/" + id).header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":false}")).andExpect(jsonPath("$.reminder.active").value(false));
        mvc.perform(delete("/api/reminders/" + id).header("Authorization", a)).andExpect(status().isOk());
        mvc.perform(get("/api/reminders")).andExpect(status().isUnauthorized());
    }

    @Test
    void schedulerFiresDueRemindersAndRepeats() throws Exception {
        String a = login(null);
        String due = Instant.now().plusSeconds(120).toString();
        String daily = om.readTree(mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Daily pill\",\"type\":\"MEDICINE\",\"repeatRule\":\"DAILY\",\"nextDueAt\":\"" + due + "\"}"))
                .andReturn().getResponse().getContentAsString()).get("reminder").get("id").asText();
        String once = om.readTree(mvc.perform(post("/api/reminders").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Repeat CBC\",\"type\":\"TEST\",\"repeatRule\":\"NONE\",\"nextDueAt\":\"" + due + "\"}"))
                .andReturn().getResponse().getContentAsString()).get("reminder").get("id").asText();
        long before = notifications.count();

        Instant later = Instant.now().plusSeconds(600);           // both are now due
        assertThat(scheduler.fireDue(later)).isGreaterThanOrEqualTo(2);
        assertThat(notifications.count()).isGreaterThanOrEqualTo(before + 2);

        Reminder d = reminders.findById(daily).orElseThrow();
        assertThat(d.getActive()).isTrue();
        assertThat(d.getNextDueAt()).isAfter(later);                // moved to next day
        assertThat(reminders.findById(once).orElseThrow().getActive()).isFalse();   // one-off deactivated
        assertThat(scheduler.fireDue(later)).isZero();            // nothing fires twice
    }

    @Test
    void nextOccurrenceSkipsMissedRuns() {
        Instant due = Instant.parse("2026-01-01T08:00:00Z"), now = Instant.parse("2026-01-03T09:00:00Z");
        assertThat(ReminderScheduler.nextOccurrence(due, "DAILY", now)).isEqualTo(Instant.parse("2026-01-04T08:00:00Z"));
        assertThat(ReminderScheduler.nextOccurrence(due, "WEEKLY", now)).isEqualTo(Instant.parse("2026-01-08T08:00:00Z"));
        assertThat(ReminderScheduler.nextOccurrence(due, "NONE", now)).isNull();
    }

    @Test
    void reportsSaveCountsAbnormalAndAreScoped() throws Exception {
        String a = login(null), b = login("PREGNANT");
        String body = "{\"title\":\"CBC\",\"reportDate\":\"2026-11-10\",\"tests\":[{\"name\":\"Hb\",\"value\":\"9.8\",\"status\":\"LOW\"},"
                + "{\"name\":\"Glucose\",\"value\":\"88\",\"status\":\"NORMAL\"}]}";
        JsonNode r = om.readTree(mvc.perform(post("/api/health-reports").header("Authorization", a)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(r.get("report").get("abnormalCount").asInt()).isEqualTo(1);
        String id = r.get("report").get("id").asText();
        mvc.perform(post("/api/health-reports").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"empty\",\"tests\":[]}")).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/health-reports/" + id).header("Authorization", b)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/health-reports/" + id).header("Authorization", a)).andExpect(status().isOk());
    }

    @Test
    void reportUploadRequiresConsentAndValidType() throws Exception {
        String a = login(null);
        MockMultipartFile pdf = new MockMultipartFile("file", "r.pdf", "application/pdf", "%PDF-1.4 test".getBytes());
        MockMultipartFile txt = new MockMultipartFile("file", "r.txt", "text/plain", "hello".getBytes());
        mvc.perform(multipart("/api/agents/report/analyze").file(pdf).header("Authorization", a)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/agents/report/analyze").file(txt).param("consent", "true").header("Authorization", a))
                .andExpect(status().isBadRequest());
        // AI service isn't running in tests -> clear 503, never a fabricated analysis
        mvc.perform(multipart("/api/agents/report/analyze").file(pdf).param("consent", "true").header("Authorization", a))
                .andExpect(status().isServiceUnavailable());
        mvc.perform(multipart("/api/agents/report/analyze").file(pdf).param("consent", "true")).andExpect(status().isUnauthorized());
        // resume upload: same checks, own types (Word allowed), AI down -> 503
        MockMultipartFile docx = new MockMultipartFile("file", "cv.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "PK test".getBytes());
        mvc.perform(multipart("/api/agents/career/analyze-resume").file(docx).header("Authorization", a)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/agents/career/analyze-resume").file(txt).param("consent", "true").header("Authorization", a))
                .andExpect(status().isServiceUnavailable());
        mvc.perform(multipart("/api/agents/career/analyze-resume").file(docx).param("consent", "true").header("Authorization", a))
                .andExpect(status().isServiceUnavailable());
    }
}
