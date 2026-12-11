from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    Index,
    Integer,
    Numeric,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base

Money = Numeric(10, 2)
Timestamp = DateTime(timezone=True)


# Shared supply layer, from the CSVs


class Supplier(Base):
    __tablename__ = "suppliers"

    supplier_id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    hq_country: Mapped[str] = mapped_column(Text)


class Factory(Base):
    __tablename__ = "factories"

    factory_id: Mapped[str] = mapped_column(Text, primary_key=True)
    supplier_id: Mapped[str] = mapped_column(ForeignKey("suppliers.supplier_id"), index=True)
    name: Mapped[str] = mapped_column(Text)
    address_line: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(Text)
    country: Mapped[str] = mapped_column(Text)


class Part(Base):
    __tablename__ = "parts"

    part_id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)


class PartSource(Base):
    __tablename__ = "part_sources"
    __table_args__ = (UniqueConstraint("part_id", "factory_id"),)

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    part_id: Mapped[str] = mapped_column(ForeignKey("parts.part_id"), index=True)
    supplier_id: Mapped[str] = mapped_column(ForeignKey("suppliers.supplier_id"), index=True)
    factory_id: Mapped[str] = mapped_column(ForeignKey("factories.factory_id"))
    unit_cost_usd: Mapped[Decimal] = mapped_column(Money)


# Private finisher layer: every row has a finisher_id


class Finisher(Base):
    __tablename__ = "finishers"

    finisher_id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    hq_country: Mapped[str] = mapped_column(Text)


class Toy(Base):
    __tablename__ = "toys"

    finisher_id: Mapped[str] = mapped_column(ForeignKey("finishers.finisher_id"), primary_key=True)
    toy_id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    retail_price_usd: Mapped[Decimal] = mapped_column(Money)
    units_per_year: Mapped[int] = mapped_column(Integer)


class BomLine(Base):
    __tablename__ = "bom_lines"
    __table_args__ = (
        ForeignKeyConstraint(["finisher_id", "toy_id"], ["toys.finisher_id", "toys.toy_id"]),
        CheckConstraint("quantity > 0", name="bom_lines_quantity_positive"),
    )

    finisher_id: Mapped[str] = mapped_column(Text, primary_key=True)
    toy_id: Mapped[str] = mapped_column(Text, primary_key=True)
    part_id: Mapped[str] = mapped_column(ForeignKey("parts.part_id"), primary_key=True, index=True)
    quantity: Mapped[int] = mapped_column(Integer)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    finisher_id: Mapped[str] = mapped_column(ForeignKey("finishers.finisher_id"))
    username: Mapped[str] = mapped_column(Text, unique=True)
    password_hash: Mapped[str] = mapped_column(Text)


class UserSession(Base):
    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(Text, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(Timestamp)
    expires_at: Mapped[datetime] = mapped_column(Timestamp)


class SupplierFlag(Base):
    __tablename__ = "supplier_flags"
    __table_args__ = (
        CheckConstraint("char_length(reason) BETWEEN 1 AND 500", name="supplier_flags_reason_length"),
        Index(
            "uq_supplier_flags_active",
            "finisher_id",
            "supplier_id",
            unique=True,
            postgresql_where=text("cleared_at IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    finisher_id: Mapped[str] = mapped_column(ForeignKey("finishers.finisher_id"), index=True)
    supplier_id: Mapped[str] = mapped_column(ForeignKey("suppliers.supplier_id"))
    reason: Mapped[str] = mapped_column(Text)
    flagged_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    flagged_at: Mapped[datetime] = mapped_column(Timestamp)
    cleared_at: Mapped[datetime | None] = mapped_column(Timestamp)
    cleared_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))


# The case (docs/decisions.md D11)


class Case(Base):
    """One document per finisher. The frontend owns its rules; the API checks ids and versions."""

    __tablename__ = "cases"

    finisher_id: Mapped[str] = mapped_column(ForeignKey("finishers.finisher_id"), primary_key=True)
    version: Mapped[int] = mapped_column(Integer)
    state: Mapped[dict] = mapped_column(JSONB)
    saved_at: Mapped[datetime] = mapped_column(Timestamp)
    saved_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


class CaseHistory(Base):
    """Every saved version, never changed."""

    __tablename__ = "case_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    finisher_id: Mapped[str] = mapped_column(ForeignKey("finishers.finisher_id"), index=True)
    version: Mapped[int] = mapped_column(Integer)
    state: Mapped[dict] = mapped_column(JSONB)
    saved_at: Mapped[datetime] = mapped_column(Timestamp)
    saved_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


# Read model: only the importer writes it


class SupplyPath(Base):
    __tablename__ = "supply_paths"
    __table_args__ = (
        ForeignKeyConstraint(["finisher_id", "toy_id"], ["toys.finisher_id", "toys.toy_id"]),
        # The PK serves toy -> suppliers.
        Index("ix_supply_paths_finisher_supplier", "finisher_id", "supplier_id"),
    )

    finisher_id: Mapped[str] = mapped_column(ForeignKey("finishers.finisher_id"), primary_key=True)
    toy_id: Mapped[str] = mapped_column(Text, primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("part_sources.id"), primary_key=True)
    part_id: Mapped[str] = mapped_column(ForeignKey("parts.part_id"))
    quantity: Mapped[int] = mapped_column(Integer)
    supplier_id: Mapped[str] = mapped_column(ForeignKey("suppliers.supplier_id"))
    factory_id: Mapped[str] = mapped_column(ForeignKey("factories.factory_id"))
    source_count: Mapped[int] = mapped_column(Integer)
