from typing import Optional
from supabase import Client, create_client

from config import settings


def get_supabase_client(use_service_role: bool = False) -> Optional[Client]:
    """Create a Supabase client if environment variables are configured.

    Args:
        use_service_role: When True, use SUPABASE_SERVICE_ROLE_KEY for
            server-only administrative tasks. Defaults to SUPABASE_ANON_KEY.
    """
    if not settings.supabase_url:
        return None

    key = (
        settings.supabase_service_role_key
        if use_service_role
        else settings.supabase_anon_key
    )
    if not key:
        return None

    return create_client(settings.supabase_url, key)
