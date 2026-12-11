import pytest


@pytest.mark.parametrize(
    ("username", "flags", "affected", "at_risk", "total"),
    [
        ("fin-001", ["SUP-014"], 22, 2, 36),
        ("fin-004", ["SUP-046"], 8, 0, 42),
        ("fin-004", ["SUP-008", "SUP-014"], 39, 0, 42),
        ("fin-002", ["SUP-023"], 11, 0, 40),
    ],
)
def test_impact_golden_numbers(client, auth, username, flags, affected, at_risk, total):
    """The table in docs/data.md."""
    headers = auth(username)
    for supplier_id in flags:
        client.post(f"/api/suppliers/{supplier_id}/flag", json={"reason": "Audit report"}, headers=headers)
    impact = client.get("/api/impact", headers=headers).json()
    totals = impact["totals"]
    assert (totals["toys_affected"], totals["toys_at_risk"], totals["toys_total"]) == (affected, at_risk, total)
    statuses = [t["status"] for t in impact["toys"]]
    assert statuses == sorted(statuses, key=["affected", "at_risk"].index)  # affected first


def test_alternatives_are_unflagged_suppliers_cheapest_first(client, auth):
    """PRT-0129 comes only from Zenith (SUP-014)."""
    fin_001 = auth("fin-001")
    client.post("/api/suppliers/SUP-014/flag", json={"reason": "Audit report"}, headers=fin_001)

    items = client.get("/api/parts/PRT-0129/alternatives", headers=fin_001).json()["items"]
    assert [(i["factory"]["factory_id"], i["unit_cost_usd"]) for i in items] == [
        ("FAC-0117", 0.13),
        ("FAC-0081", 0.24),
        ("FAC-0032", 1.25),
    ]
    assert not any(i["supplier"]["flagged"] or i["supplier"]["supplier_id"] == "SUP-014" for i in items)

    # Flagging the cheapest (SUP-025) drops it.
    client.post("/api/suppliers/SUP-025/flag", json={"reason": "Audit report"}, headers=fin_001)
    items = client.get("/api/parts/PRT-0129/alternatives", headers=fin_001).json()["items"]
    assert "SUP-025" not in {i["supplier"]["supplier_id"] for i in items}
