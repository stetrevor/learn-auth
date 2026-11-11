from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Required: must be provided in docker-compose.yml
    learn_auth_client_origin: str
    supertokens_app_name: str
    supertokens_authn_service_origin: str
    supertokens_learn_auth_client_origin: str
    supertokens_connection_uri: str
    supertokens_api_key: str
    cookie_domain: str
    cookie_secure: str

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
