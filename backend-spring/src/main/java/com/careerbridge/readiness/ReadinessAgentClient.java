package com.careerbridge.readiness;

import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Calls the AI assessor: writes the paper, and scores written answers against their rubric. */
@Component
public class ReadinessAgentClient {
    private final RestClient client;

    public ReadinessAgentClient(AppProperties props) {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Duration.ofSeconds(5));
        f.setReadTimeout(Duration.ofSeconds(180));
        RestClient.Builder b = RestClient.builder().baseUrl(props.getAi().getServiceUrl()).requestFactory(f);
        String key = props.getAi().getInternalKey();
        if (key != null && !key.isBlank()) b.defaultHeader("X-Internal-Service-Key", key);
        this.client = b.build();
    }

    public Map<String, Object> generate(String role, String level, String background) {
        return post("/api/v1/readiness/generate", Map.of("role", role, "level", level, "background", background),
                "The assessor could not prepare your assessment right now. Please try again in a few minutes.");
    }

    public Map<String, Object> grade(String role, Map<?, ?> question, String answer) {
        Map<String, Object> body = new HashMap<>(Map.of("role", role, "question", question.get("question"), "modelAnswer", question.get("modelAnswer"),
                "rubric", question.get("rubric"), "answer", answer, "marks", question.get("marks")));
        for (String k : List.of("language", "starterCode", "examples")) if (question.get(k) != null) body.put(k, question.get(k));   // coding tasks
        return post("/api/v1/readiness/grade", body,
                "Your answers are saved, but scoring is not available right now. Please press Submit again in a few minutes.");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> post(String path, Map<String, Object> body, String failure) {
        try {
            Map<String, Object> r = client.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);
            if (r != null) return r;
        } catch (RestClientException ex) {
            // same message for every cause; details are in the AI service log
        }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, failure);
    }
}
