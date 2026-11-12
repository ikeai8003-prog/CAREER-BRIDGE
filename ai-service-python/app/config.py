from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Career Bridge AI Service"
    app_version: str = "1.0.0"
    host: str = "0.0.0.0"
    port: int = 8000
    internal_service_key: str = ""
    gemini_api_key: str = ""
    openai_api_key: str = ""
    spring_core_url: str = "http://127.0.0.1:8080"


settings = Settings()

