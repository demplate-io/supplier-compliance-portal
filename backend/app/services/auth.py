import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import schemas
from app.core.config import settings
from app.core.security import hash_password, hash_token, verify_password
from app.core.tenant import Tenant
from app.models import Finisher, User, UserSession

# Checked for unknown usernames, so both failures take the same time.
_DUMMY_HASH = hash_password(secrets.token_hex(8))


def _identity(user: User, finisher: Finisher) -> schemas.MeResponse:
    return schemas.MeResponse(
        user=schemas.User(username=user.username),
        finisher=schemas.Finisher(finisher_id=finisher.finisher_id, name=finisher.name),
    )


def login(db: Session, username: str, password: str) -> schemas.LoginResponse | None:
    row = db.execute(
        select(User, Finisher).join(Finisher, Finisher.finisher_id == User.finisher_id).where(User.username == username)
    ).first()
    if row is None:
        verify_password(password, _DUMMY_HASH)
        return None
    if not verify_password(password, row.User.password_hash):
        return None
    now = datetime.now(UTC)
    token = secrets.token_urlsafe(32)
    db.add(
        UserSession(
            token_hash=hash_token(token),
            user_id=row.User.id,
            created_at=now,
            expires_at=now + timedelta(hours=settings.session_ttl_hours),
        )
    )
    db.commit()
    identity = _identity(row.User, row.Finisher)
    return schemas.LoginResponse(token=token, user=identity.user, finisher=identity.finisher)


def tenant_for_token(db: Session, token: str) -> Tenant | None:
    """An expired session is deleted."""
    row = db.execute(
        select(UserSession, User)
        .join(User, User.id == UserSession.user_id)
        .where(UserSession.token_hash == hash_token(token))
    ).first()
    if row is None:
        return None
    if row.UserSession.expires_at <= datetime.now(UTC):
        db.delete(row.UserSession)
        db.commit()
        return None
    return Tenant(finisher_id=row.User.finisher_id, user_id=row.User.id, username=row.User.username)


def logout(db: Session, tenant: Tenant, token: str) -> None:
    db.execute(
        delete(UserSession).where(UserSession.token_hash == hash_token(token), UserSession.user_id == tenant.user_id)
    )
    db.commit()


def me(db: Session, tenant: Tenant) -> schemas.MeResponse:
    row = db.execute(
        select(User, Finisher).join(Finisher, Finisher.finisher_id == User.finisher_id).where(User.id == tenant.user_id)
    ).one()
    return _identity(row.User, row.Finisher)
