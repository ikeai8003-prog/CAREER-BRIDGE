@echo off
set DB_URL=jdbc:mysql://localhost:3306/career_bridge?useSSL=false^&allowPublicKeyRetrieval=true^&serverTimezone=UTC
set DB_USERNAME=harsha
set DB_PASSWORD=harsha
set JWT_SECRET=careerbridge_jwt_secret_dev_key_at_least_32_chars_long_2026
set CLIENT_ORIGIN=http://localhost:5173
set AI_SERVICE_URL=http://127.0.0.1:8000
set AI_INTERNAL_KEY=careerbridge_internal_ai_secret_dev
set AI_TIMEOUT_MS=15000
set STORAGE_MODE=local
set UPLOAD_DIR=./uploads
set REDIS_ENABLED=false
set KAFKA_ENABLED=false
java -jar backend-spring\target\careerbridge-core-0.0.1-SNAPSHOT.jar
