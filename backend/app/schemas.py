"""The API contract (docs/decisions.md D10): openapi.json and the frontend types come from these."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

from app.domain.exposure import Status


class Error(BaseModel):
    detail: str


class LoginRequest(BaseModel):
    username: str
    password: str


class User(BaseModel):
    username: str


class Finisher(BaseModel):
    finisher_id: str
    name: str


class MeResponse(BaseModel):
    user: User
    finisher: Finisher


class LoginResponse(MeResponse):
    token: str


class SupplierRef(BaseModel):
    supplier_id: str
    name: str
    flagged: bool  # by my finisher


class FactoryRef(BaseModel):
    factory_id: str
    name: str
    address_line: str | None
    city: str | None
    country: str


class TraceStep(BaseModel):
    """One path toy -> part -> flagged supplier -> factory."""

    part_id: str
    part_name: str
    quantity: int
    supplier: SupplierRef
    factory: FactoryRef
    sole_source: bool


class ToySummary(BaseModel):
    """Price, volume, exposure and status are always MY finisher's."""

    toy_id: str
    name: str
    retail_price_usd: float
    units_per_year: int
    exposure_usd: float
    status: Status
    part_count: int
    flagged_part_count: int
    flagged_piece_count: int  # sum of those parts' BOM quantities


class Flag(BaseModel):
    supplier_id: str
    reason: str
    flagged_by: str
    flagged_at: datetime


class ToysResponse(BaseModel):
    items: list[ToySummary]


class BomSource(BaseModel):
    supplier: SupplierRef
    factory: FactoryRef
    unit_cost_usd: float


class BomLine(BaseModel):
    part_id: str
    part_name: str
    quantity: int
    status: Status
    sources: list[BomSource]


class ToyDetail(BaseModel):
    toy: ToySummary
    bom: list[BomLine]  # worst status first
    trace: list[TraceStep]


class AlternativesResponse(BaseModel):
    """Same part type from suppliers I already use and haven't flagged, cheapest first (max 3)."""

    items: list[BomSource]


class SupplierSummary(BaseModel):
    supplier_id: str
    name: str
    hq_country: str
    flag: Flag | None
    part_count: int
    toy_count: int
    exposure_usd: float


class SuppliersResponse(BaseModel):
    items: list[SupplierSummary]


class FlagRequest(BaseModel):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class ImpactTotals(BaseModel):
    toys_total: int
    toys_affected: int
    toys_at_risk: int
    exposure_affected_usd: float
    exposure_at_risk_usd: float


class ImpactToy(ToySummary):
    trace: list[TraceStep]


class ImpactResponse(BaseModel):
    flagged_suppliers: list[SupplierRef]
    totals: ImpactTotals
    toys: list[ImpactToy]  # hit toys only, worst first


class Stamp(BaseModel):
    """When a step was recorded, and by which user (username)."""

    at: datetime
    by: str


class Covered(Stamp):
    """A step and the flagged suppliers it dealt with: flagging another one reopens it."""

    suppliers: list[str]


class Answer(Covered):
    """Which source made the stock of a part with two sources."""

    value: Literal["flagged", "clean", "asked"]


class Recall(Covered):
    """Started = retailers notified. Then stock pulled, then closed."""

    pulled: Stamp | None = None
    closed: Stamp | None = None


class NewSource(Covered):
    """The source chosen for one part. Then spec check, first order, delivery received."""

    key: str  # factory_id
    supplier_id: str
    label: str
    spec: Stamp | None = None
    ordered: Stamp | None = None
    received: Stamp | None = None


class Discontinued(Covered):
    """The toy is discontinued instead of re-sourced. Then its listing is removed."""

    removed: Stamp | None = None


class CleanSwitch(Covered):
    """No recall: the parts are ordered only from their clean second source. Then orders moved."""

    summary: str
    to: list[str]
    moved: Stamp | None = None


class ToyCase(BaseModel):
    recall: Recall | None = None
    answers: dict[str, Answer] = {}  # by part_id
    alt: dict[str, str] = {}  # by part_id: picked, not yet chosen
    sources: dict[str, NewSource] = {}  # by part_id
    failed: dict[str, list[str]] = {}  # by part_id: sources that failed the spec check
    discontinued: Discontinued | None = None
    clean_switch: CleanSwitch | None = None


class Halt(BaseModel):
    """One flagged supplier's order halt."""

    halted: Stamp | None = None
    lifted: Stamp | None = None


class CaseState(BaseModel):
    halts: dict[str, Halt] = {}  # by supplier_id
    toys: dict[str, ToyCase] = {}  # by toy_id


class CaseResponse(BaseModel):
    version: int  # 0 before the first save
    state: CaseState


class CaseSave(BaseModel):
    base_version: int  # 409 if it isn't the current version
    state: CaseState
