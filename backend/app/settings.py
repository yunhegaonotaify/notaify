from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    openai_api_key: str = ""
    anthropic_api_key: str = ""
    chroma_persist_dir: str = "./chroma-data"
    embedding_model: str = "text-embedding-3-small"
    chat_model: str = "claude-sonnet-4-6"
    port: int = 8000


@lru_cache
def get_settings() -> Settings:
    return Settings()
