package com.careerbridge.training;

import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Calls the AI service for lessons and exam questions. Question source is a setting (sample AI questions for now). */
@Component
public class TrainingContentClient {
    private final RestClient client;
    private final String questionSource;

    public TrainingContentClient(AppProperties props,
                                 @org.springframework.beans.factory.annotation.Value("${careerbridge.training.question-source:ai_sample}") String questionSource) {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Duration.ofSeconds(5));
        f.setReadTimeout(Duration.ofSeconds(120));
        RestClient.Builder b = RestClient.builder().baseUrl(props.getAi().getServiceUrl()).requestFactory(f);
        String key = props.getAi().getInternalKey();
        if (key != null && !key.isBlank()) b.defaultHeader("X-Internal-Service-Key", key);
        this.client = b.build();
        this.questionSource = questionSource;
    }

    public String questionSource() { return questionSource; }

    @SuppressWarnings("unchecked")
    public Map<String, Object> lesson(String track, String module, List<String> objectives, String background) {
        return post("/api/v1/training/lesson", Map.of("track", track, "module", module, "objectives", objectives, "background", background));
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> questions(String track, String topic, List<String> objectives, int n) {
        Map<String, Object> r = post("/api/v1/training/questions",
                Map.of("track", track, "topic", topic, "objectives", objectives, "n", n, "source", questionSource));
        Object qs = r.get("questions");
        if (!(qs instanceof List<?> l) || l.isEmpty()) throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not prepare questions. Please try again.");
        return (List<Map<String, Object>>) qs;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> post(String path, Map<String, Object> body) {
        try {
            Map<String, Object> r = client.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);
            return r == null ? Map.of() : r;
        } catch (RestClientResponseException ex) {
            throw new ApiException(ex.getStatusCode().value() == 503 ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
                    "The tutor could not prepare this right now. Please try again.");
        } catch (ResourceAccessException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The tutor is not available right now. Please try again in a few minutes.");
        }
    }
}
