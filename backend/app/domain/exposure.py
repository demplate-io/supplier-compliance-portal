"""Impact rules (docs/decisions.md D2), pure. Rows are flagged supply paths only: anything else is clear."""

from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from decimal import Decimal
from typing import Literal, Protocol

Status = Literal["clear", "at_risk", "affected"]

RANK: dict[Status, int] = {"affected": 0, "at_risk": 1, "clear": 2}


class PathRow(Protocol):
    toy_id: str
    part_id: str
    source_count: int
    quantity: int


def classify_parts(flagged_rows: Iterable[PathRow]) -> dict[tuple[str, str], Status]:
    """Affected when every source of a part is flagged, at risk when only some are."""
    rows = list(flagged_rows)
    flagged = Counter((r.toy_id, r.part_id) for r in rows)
    sources = {(r.toy_id, r.part_id): r.source_count for r in rows}
    return {key: "affected" if n >= sources[key] else "at_risk" for key, n in flagged.items()}


def toy_status(part_statuses: Iterable[Status]) -> Status:
    """The worst part status, or clear."""
    return min(part_statuses, key=RANK.__getitem__, default="clear")


def toy_statuses(part_statuses: dict[tuple[str, str], Status]) -> dict[str, Status]:
    by_toy: dict[str, list[Status]] = {}
    for (toy_id, _), status in part_statuses.items():
        by_toy.setdefault(toy_id, []).append(status)
    return {toy_id: toy_status(statuses) for toy_id, statuses in by_toy.items()}


def flagged_part_counts(part_statuses: dict[tuple[str, str], Status]) -> Counter[str]:
    return Counter(toy_id for toy_id, _ in part_statuses)


def flagged_piece_counts(flagged_rows: Iterable[PathRow]) -> Counter[str]:
    """Sum of BOM quantities; a part with several flagged sources counts once."""
    pieces: Counter[str] = Counter()
    seen: set[tuple[str, str]] = set()
    for r in flagged_rows:
        if (r.toy_id, r.part_id) not in seen:
            seen.add((r.toy_id, r.part_id))
            pieces[r.toy_id] += r.quantity
    return pieces


@dataclass(frozen=True)
class ToyHits:
    """What the flagged paths do to each toy and its parts."""

    part_statuses: dict[tuple[str, str], Status]
    statuses: dict[str, Status]
    parts: Counter[str]
    pieces: Counter[str]

    def status(self, toy_id: str) -> Status:
        return self.statuses.get(toy_id, "clear")


def toy_hits(flagged_rows: Sequence[PathRow]) -> ToyHits:
    part_statuses = classify_parts(flagged_rows)
    return ToyHits(
        part_statuses,
        toy_statuses(part_statuses),
        flagged_part_counts(part_statuses),
        flagged_piece_counts(flagged_rows),
    )


def exposure_usd(retail_price_usd: Decimal, units_per_year: int) -> Decimal:
    """Annual revenue at stake."""
    return retail_price_usd * units_per_year


def is_sole_source(row: PathRow) -> bool:
    return row.source_count == 1
