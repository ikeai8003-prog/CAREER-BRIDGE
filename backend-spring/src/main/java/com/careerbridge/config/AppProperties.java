package com.careerbridge.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "careerbridge")
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Cors cors = new Cors();
    private Ai ai = new Ai();
    private Storage storage = new Storage();
    private Video video = new Video();
    private YouTube youtube = new YouTube();
    private Sms sms = new Sms();
    private Otp otp = new Otp();

    public Jwt getJwt() {
        return jwt;
    }

    public void setJwt(Jwt jwt) {
        this.jwt = jwt;
    }

    public Cors getCors() {
        return cors;
    }

    public void setCors(Cors cors) {
        this.cors = cors;
    }

    public Ai getAi() {
        return ai;
    }

    public void setAi(Ai ai) {
        this.ai = ai;
    }

    public Storage getStorage() {
        return storage;
    }

    public void setStorage(Storage storage) {
        this.storage = storage;
    }

    public static class Jwt {
        private String secret = "";
        private long expirationMs = 604800000L;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public long getExpirationMs() {
            return expirationMs;
        }

        public void setExpirationMs(long expirationMs) {
            this.expirationMs = expirationMs;
        }
    }

    public static class Cors {
        private String allowedOrigins = "http://localhost:5173";

        public String getAllowedOrigins() {
            return allowedOrigins;
        }

        public void setAllowedOrigins(String allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }
    }

    public static class Ai {
        private boolean enabled = true;
        private String serviceUrl = "http://127.0.0.1:8000";
        private String internalKey = "";
        private int timeoutMs = 15000;

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getServiceUrl() {
            return serviceUrl;
        }

        public void setServiceUrl(String serviceUrl) {
            this.serviceUrl = serviceUrl;
        }

        public String getInternalKey() {
            return internalKey;
        }

        public void setInternalKey(String internalKey) {
            this.internalKey = internalKey;
        }

        public int getTimeoutMs() {
            return timeoutMs;
        }

        public void setTimeoutMs(int timeoutMs) {
            this.timeoutMs = timeoutMs;
        }
    }

    public static class Storage {
        private String mode = "local";
        private String uploadDir = "./uploads";
        private String privateDir = "./private-uploads";
        private long maxJobDocumentBytes = 10L * 1024L * 1024L;
        private long maxCommunityImageBytes = 5L * 1024L * 1024L;
        private long maxCommunityResourceBytes = 10L * 1024L * 1024L;
        private long maxVideoBytes = 500L * 1024L * 1024L;
        private long maxAudioTrackBytes = 100L * 1024L * 1024L;
        private long maxSubtitleBytes = 5L * 1024L * 1024L;
        private String s3Endpoint = "";
        private String s3Bucket = "career-bridge-files";
        private String s3AccessKey = "";
        private String s3SecretKey = "";

        public String getMode() {
            return mode;
        }

        public void setMode(String mode) {
            this.mode = mode;
        }

        public String getUploadDir() {
            return uploadDir;
        }

        public void setUploadDir(String uploadDir) {
            this.uploadDir = uploadDir;
        }

        public String getPrivateDir() {
            return privateDir;
        }

        public void setPrivateDir(String privateDir) {
            this.privateDir = privateDir;
        }

        public long getMaxJobDocumentBytes() {
            return maxJobDocumentBytes;
        }

        public void setMaxJobDocumentBytes(long maxJobDocumentBytes) {
            this.maxJobDocumentBytes = maxJobDocumentBytes;
        }

        public long getMaxCommunityImageBytes() {
            return maxCommunityImageBytes;
        }

        public void setMaxCommunityImageBytes(long maxCommunityImageBytes) {
            this.maxCommunityImageBytes = maxCommunityImageBytes;
        }

        public long getMaxCommunityResourceBytes() {
            return maxCommunityResourceBytes;
        }

        public void setMaxCommunityResourceBytes(long maxCommunityResourceBytes) {
            this.maxCommunityResourceBytes = maxCommunityResourceBytes;
        }

        public long getMaxVideoBytes() {
            return maxVideoBytes;
        }

        public void setMaxVideoBytes(long maxVideoBytes) {
            this.maxVideoBytes = maxVideoBytes;
        }

        public long getMaxAudioTrackBytes() {
            return maxAudioTrackBytes;
        }

        public void setMaxAudioTrackBytes(long maxAudioTrackBytes) {
            this.maxAudioTrackBytes = maxAudioTrackBytes;
        }

        public long getMaxSubtitleBytes() {
            return maxSubtitleBytes;
        }

        public void setMaxSubtitleBytes(long maxSubtitleBytes) {
            this.maxSubtitleBytes = maxSubtitleBytes;
        }

        public String getS3Endpoint() {
            return s3Endpoint;
        }

        public void setS3Endpoint(String s3Endpoint) {
            this.s3Endpoint = s3Endpoint;
        }

        public String getS3Bucket() {
            return s3Bucket;
        }

        public void setS3Bucket(String s3Bucket) {
            this.s3Bucket = s3Bucket;
        }

        public String getS3AccessKey() {
            return s3AccessKey;
        }

        public void setS3AccessKey(String s3AccessKey) {
            this.s3AccessKey = s3AccessKey;
        }

        public String getS3SecretKey() {
            return s3SecretKey;
        }

        public void setS3SecretKey(String s3SecretKey) {
            this.s3SecretKey = s3SecretKey;
        }
    }

    public Video getVideo() {
        return video;
    }

    public void setVideo(Video video) {
        this.video = video;
    }

    public YouTube getYoutube() {
        return youtube;
    }

    public void setYoutube(YouTube youtube) {
        this.youtube = youtube;
    }

    public static class Video {
        private String ffmpegPath = "ffmpeg";
        private String ffprobePath = "ffprobe";
        private boolean autoTranscodeOnUpload = true;
        private long signedUrlTtlSeconds = 7200L;

        public String getFfmpegPath() { return ffmpegPath; }
        public void setFfmpegPath(String ffmpegPath) { this.ffmpegPath = ffmpegPath; }
        public String getFfprobePath() { return ffprobePath; }
        public void setFfprobePath(String ffprobePath) { this.ffprobePath = ffprobePath; }
        public boolean isAutoTranscodeOnUpload() { return autoTranscodeOnUpload; }
        public void setAutoTranscodeOnUpload(boolean autoTranscodeOnUpload) { this.autoTranscodeOnUpload = autoTranscodeOnUpload; }
        public long getSignedUrlTtlSeconds() { return signedUrlTtlSeconds; }
        public void setSignedUrlTtlSeconds(long signedUrlTtlSeconds) { this.signedUrlTtlSeconds = signedUrlTtlSeconds; }
    }

    public static class YouTube {
        private String apiKey = "";
        private int quotaDailyLimit = 10000;
        private String baseUrl = "https://www.googleapis.com/youtube/v3";

        public String getApiKey() { return apiKey; }
        public void setApiKey(String apiKey) { this.apiKey = apiKey; }
        public int getQuotaDailyLimit() { return quotaDailyLimit; }
        public void setQuotaDailyLimit(int quotaDailyLimit) { this.quotaDailyLimit = quotaDailyLimit; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
    }

    public Sms getSms() {
        return sms;
    }

    public void setSms(Sms sms) {
        this.sms = sms;
    }

    public Otp getOtp() {
        return otp;
    }

    public void setOtp(Otp otp) {
        this.otp = otp;
    }

    public static class Otp {
        private String mode = "SMS";
        private int resendCooldownSeconds = 30;

        public String getMode() { return mode; }
        public void setMode(String mode) { this.mode = mode; }
        public int getResendCooldownSeconds() { return resendCooldownSeconds; }
        public void setResendCooldownSeconds(int resendCooldownSeconds) { this.resendCooldownSeconds = resendCooldownSeconds; }
    }

    public static class Sms {
        private String provider = "dev";
        private String twilioAccountSid = "";
        private String twilioAuthToken = "";
        private String twilioFromNumber = "";
        private String webhookUrl = "";
        private int otpExpirationSeconds = 300;
        private int maxAttempts = 5;

        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getTwilioAccountSid() { return twilioAccountSid; }
        public void setTwilioAccountSid(String twilioAccountSid) { this.twilioAccountSid = twilioAccountSid; }
        public String getTwilioAuthToken() { return twilioAuthToken; }
        public void setTwilioAuthToken(String twilioAuthToken) { this.twilioAuthToken = twilioAuthToken; }
        public String getTwilioFromNumber() { return twilioFromNumber; }
        public void setTwilioFromNumber(String twilioFromNumber) { this.twilioFromNumber = twilioFromNumber; }
        public String getWebhookUrl() { return webhookUrl; }
        public void setWebhookUrl(String webhookUrl) { this.webhookUrl = webhookUrl; }
        public int getOtpExpirationSeconds() { return otpExpirationSeconds; }
        public void setOtpExpirationSeconds(int otpExpirationSeconds) { this.otpExpirationSeconds = otpExpirationSeconds; }
        public int getMaxAttempts() { return maxAttempts; }
        public void setMaxAttempts(int maxAttempts) { this.maxAttempts = maxAttempts; }
    }
}
