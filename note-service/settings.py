from functools import lru_cache

from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Required: must be provided in docker-compose.yml
    learn_auth_client_origin: str
    postgres_user: str
    postgres_password: str

    @computed_field
    @property
    def postgres_connection_uri(self) -> str:
        return f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}@postgres:5432/notes"

    cerbos_host: str = "http://cerbos:3592"

    # Strict environment-only loading
    model_config = SettingsConfigDict(
        extra="ignore",
        case_sensitive=False,
        empty_strings_allowed=False,
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


# Crashes the container at import if frontend_url is missing
settings = get_settings()
