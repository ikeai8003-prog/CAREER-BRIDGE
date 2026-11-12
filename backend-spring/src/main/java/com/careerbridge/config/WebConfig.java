package com.careerbridge.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;

@Configuration
@EnableConfigurationProperties(AppProperties.class)
public class WebConfig implements WebMvcConfigurer {

    private final AppProperties appProperties;

    public WebConfig(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Bean
    public RestClient aiRestClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMs = Math.max(200, appProperties.getAi().getTimeoutMs());
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));

        RestClient.Builder builder = RestClient.builder()
                .baseUrl(appProperties.getAi().getServiceUrl())
                .requestFactory(factory);

        String key = appProperties.getAi().getInternalKey();
        if (key != null && !key.isBlank()) {
            builder.defaultHeader("X-Internal-Service-Key", key);
        }
        return builder.build();
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        try {
            Path uploadPath = Paths.get(appProperties.getStorage().getUploadDir()).toAbsolutePath().normalize();
            Files.createDirectories(uploadPath);
            String locationUri = uploadPath.toUri().toString();
            if (!locationUri.endsWith("/")) {
                locationUri = locationUri + "/";
            }
            registry.addResourceHandler("/uploads/**")
                    .addResourceLocations(locationUri);
        } catch (Exception ignored) {
        }
    }
}
