from functools import lru_cache

from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


class Settings(BaseSettings):
    # Required: must be provided in docker-compose.yml
    cookie_domain: str
    cookie_secure: bool

    learn_auth_client_origin: str

    postgres_host: str
    postgres_port: str
    postgres_user: str
    postgres_password: str
    postgres_database_name_note_service: str

    @computed_field
    @property
    def postgres_connection_uri(self) -> str:
        return URL.create(
            drivername="postgresql+asyncpg",
            username=self.postgres_user,
            password=self.postgres_password,
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_database_name_note_service,
        )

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
