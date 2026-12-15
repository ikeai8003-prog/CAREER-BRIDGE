package com.careerbridge.learning;

import com.careerbridge.config.AppProperties;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "youtube.api")
public class YouTubeApiConfiguration {

    private String key = "";
    private String baseUrl = "https://www.googleapis.com/youtube/v3";
    private int quotaDailyLimit = 10000;
    private int timeoutMs = 10000;

    public String getKey() {
        return key;
    }

    public void setKey(String key) {
        this.key = key;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public int getQuotaDailyLimit() {
        return quotaDailyLimit;
    }

    public void setQuotaDailyLimit(int quotaDailyLimit) {
        this.quotaDailyLimit = quotaDailyLimit;
    }

    public int getTimeoutMs() {
        return timeoutMs;
    }

    public void setTimeoutMs(int timeoutMs) {
        this.timeoutMs = timeoutMs;
    }

    public String resolveApiKey(AppProperties appProperties) {
        if (this.key != null && !this.key.isBlank()) {
            return this.key.trim();
        }
        if (appProperties != null && appProperties.getYoutube() != null
                && appProperties.getYoutube().getApiKey() != null
                && !appProperties.getYoutube().getApiKey().isBlank()) {
            return appProperties.getYoutube().getApiKey().trim();
        }
        return "";
    }

    public String resolveBaseUrl(AppProperties appProperties) {
        if (this.baseUrl != null && !this.baseUrl.isBlank()) {
            return this.baseUrl.trim().replaceAll("/+$", "");
        }
        if (appProperties != null && appProperties.getYoutube() != null
                && appProperties.getYoutube().getBaseUrl() != null
                && !appProperties.getYoutube().getBaseUrl().isBlank()) {
            return appProperties.getYoutube().getBaseUrl().trim().replaceAll("/+$", "");
        }
        return "https://www.googleapis.com/youtube/v3";
    }

    public int resolveQuotaDailyLimit(AppProperties appProperties) {
        if (this.quotaDailyLimit > 0) {
            return this.quotaDailyLimit;
        }
        if (appProperties != null && appProperties.getYoutube() != null && appProperties.getYoutube().getQuotaDailyLimit() > 0) {
            return appProperties.getYoutube().getQuotaDailyLimit();
        }
        return 10000;
    }

    @Override
    public String toString() {
        return "YouTubeApiConfiguration{baseUrl='" + baseUrl + "', quotaDailyLimit=" + quotaDailyLimit
                + ", timeoutMs=" + timeoutMs + ", keyConfigured=" + (key != null && !key.isBlank()) + "}";
    }
}
