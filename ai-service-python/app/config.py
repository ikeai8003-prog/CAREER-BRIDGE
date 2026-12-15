from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Career Bridge AI Service"
    app_version: str = "1.0.0"
    host: str = "0.0.0.0"
    port: int = 8000
    internal_service_key: str = ""
    require_internal_service_key: bool = False
    gemini_api_key: str = ""
    openai_api_key: str = ""
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    ai_career_timeout_seconds: float = 50.0
    ai_coach_timeout_seconds: float = 25.0
    easyocr_module_path: str = ""
    easyocr_max_concurrent: int = 1
    spring_core_url: str = "http://127.0.0.1:8080"


settings = Settings()

