from dataclasses import dataclass


@dataclass(frozen=True)
class Tenant:
    """Who is asking; built only from the session token."""

    finisher_id: str
    user_id: int
    username: str
