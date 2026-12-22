import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from backend/.env or project root .env if present
_BASE_DIR = Path(__file__).resolve().parent
load_dotenv(_BASE_DIR / ".env")
load_dotenv(_BASE_DIR.parent / ".env")


class Settings:
    """Application settings loaded from environment variables."""

    def __init__(self) -> None:
        self.supabase_url: str = os.getenv("SUPABASE_URL", "").strip()
        self.supabase_anon_key: str = os.getenv("SUPABASE_ANON_KEY", "").strip()
        self.supabase_service_role_key: str = os.getenv(
            "SUPABASE_SERVICE_ROLE_KEY", ""
        ).strip()
        self.frontend_origin: str = os.getenv(
            "FRONTEND_ORIGIN", "http://localhost:5173"
        ).strip()

    @property
    def is_supabase_configured(self) -> bool:
        """Return True when the Supabase URL and at least one API key are set."""
        return bool(
            self.supabase_url
            and (self.supabase_anon_key or self.supabase_service_role_key)
        )


settings = Settings()
