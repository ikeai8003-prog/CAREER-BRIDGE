package com.careerbridge.wellness;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "careerbridge.reminders.interval-ms=3600000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WellnessApiTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    private String login(String journey) throws Exception {
        String res = mvc.perform(post("/api/auth/demo-login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"RETURNER\",\"journey\":\"" + journey + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + om.readTree(res).get("token").asText();
    }

    @Test
    void medicineScheduleCreatesRemindersLogsDosesAndIsPrivate() throws Exception {
        String a = login("PREGNANT"), b = login("CAREER_BREAK");
        String today = LocalDate.now().toString();
        String at1 = Instant.now().plus(Duration.ofHours(1)).toString(), at2 = Instant.now().plus(Duration.ofHours(9)).toString();
        String res = mvc.perform(post("/api/wellness/medications").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Iron tablet\",\"doseText\":\"1 tablet\",\"times\":[\"21:00\",\"14:00\"],\"startDate\":\"" + today
                                + "\",\"source\":\"prescription\",\"remindAt\":[\"" + at1 + "\",\"" + at2 + "\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.schedule.timesCsv").value("14:00,21:00"))
                .andExpect(jsonPath("$.schedule.source").value("PRESCRIPTION"))
                .andExpect(jsonPath("$.disclaimer").exists())
                .andReturn().getResponse().getContentAsString();
        String id = om.readTree(res).get("schedule").get("id").asText();

        mvc.perform(get("/api/reminders").header("Authorization", a))
                .andExpect(jsonPath("$.reminders[?(@.source=='MEDICATION')]").isNotEmpty());
        mvc.perform(get("/api/wellness/medications?date=" + today).header("Authorization", a))
                .andExpect(jsonPath("$.today.length()").value(2))
                .andExpect(jsonPath("$.today[0].status").value("PENDING"));

        mvc.perform(post("/api/wellness/medications/" + id + "/doses").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"" + today + "\",\"time\":\"14:00\",\"status\":\"taken\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/wellness/medications/" + id + "/doses").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"" + today + "\",\"time\":\"14:00\",\"status\":\"SKIPPED\"}")).andExpect(status().isOk());   // change, not duplicate
        mvc.perform(get("/api/wellness/medications?date=" + today).header("Authorization", a))
                .andExpect(jsonPath("$.today[0].status").value("SKIPPED"));

        // validation
        mvc.perform(post("/api/wellness/medications/" + id + "/doses").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"" + today + "\",\"time\":\"10:00\",\"status\":\"TAKEN\"}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/wellness/medications").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"X\",\"times\":[\"25:00\"],\"startDate\":\"" + today + "\"}")).andExpect(status().isBadRequest());

        // another user cannot see or change it
        mvc.perform(post("/api/wellness/medications/" + id + "/doses").header("Authorization", b).contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"" + today + "\",\"time\":\"14:00\",\"status\":\"TAKEN\"}")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/wellness/medications/" + id).header("Authorization", b)).andExpect(status().isNotFound());

        // delete removes its reminders
        mvc.perform(delete("/api/wellness/medications/" + id).header("Authorization", a)).andExpect(status().isOk());
        mvc.perform(get("/api/reminders").header("Authorization", a))
                .andExpect(jsonPath("$.reminders[?(@.source=='MEDICATION')]").isEmpty());
    }

    @Test
    void waterLogHasNoInventedTarget() throws Exception {
        String a = login("PREGNANT");
        mvc.perform(get("/api/wellness/hydration").header("Authorization", a))
                .andExpect(jsonPath("$.totalMl").value(0)).andExpect(jsonPath("$.targetMl").doesNotExist());
        mvc.perform(post("/api/wellness/hydration").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"amountMl\":250}")).andExpect(status().isOk());
        mvc.perform(post("/api/wellness/hydration").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"amountMl\":5000}")).andExpect(status().isBadRequest());
        mvc.perform(put("/api/wellness/hydration/target").header("Authorization", a).contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetMl\":2500,\"source\":\"CLINICIAN\"}")).andExpect(status().isOk());
        mvc.perform(get("/api/wellness/hydration").header("Authorization", a))
                .andExpect(jsonPath("$.totalMl").value(250)).andExpect(jsonPath("$.targetMl").value(2500))
                .andExpect(jsonPath("$.targetSource").value("CLINICIAN"));
    }
}
