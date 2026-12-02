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
    nvidia_api_key: str = ""
    nvidia_base_url: str = "https://integrate.api.nvidia.com/v1"
    nvidia_model: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    # Report/photo extraction (Milestone 3): vision model, optionally a separate key
    nvidia_extract_api_key: str = ""
    nvidia_extract_model: str = "nvidia/nemotron-3.5-super-vl-120b-a12b"
    # Second provider (OpenAI-compatible). Used when NVIDIA fails or when listed first in ai_text_providers.
    groq_api_key: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_model: str = "openai/gpt-oss-120b"
    groq_vision_model: str = ""          # optional; empty = photos/scans use NVIDIA only
    ai_text_providers: str = "nvidia,groq"
    agent_memory_path: str = "data/agent_memory.sqlite"


settings = Settings()

