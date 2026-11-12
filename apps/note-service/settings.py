from functools import lru_cache

from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


class Settings(BaseSettings):
    # Required: must be provided in docker-compose.yml
    cookie_domain: str
    cookie_secure: bool

    learn_auth_client_origin: str

    postgresql_host: str
    postgresql_port: str
    postgresql_user: str
    postgresql_password: str
    postgresql_database_name_note_service: str

    @computed_field
    @property
    def postgres_connection_uri(self) -> str:
        return URL.create(
            drivername="postgresql+asyncpg",
            username=self.postgresql_user,
            password=self.postgresql_password,
            host=self.postgresql_host,
            port=self.postgresql_port,
            database=self.postgresql_database_name_note_service,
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
