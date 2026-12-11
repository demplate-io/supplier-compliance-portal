from pathlib import Path
from typing import Annotated, Any

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="FAIRTOY_", env_file=".env", extra="ignore", frozen=True)

    db_url: str = "postgresql+psycopg://fairtoy:fairtoy@localhost:5432/fairtoy"
    data_dir: Path = REPO_ROOT / "data"
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    session_ttl_hours: int = 8

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: Any) -> Any:
        return [origin.strip() for origin in value.split(",")] if isinstance(value, str) else value


settings = Settings()
