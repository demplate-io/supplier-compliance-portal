from sqlalchemy import func, select

from app.models import CaseHistory, Toy


def test_the_case_is_per_finisher_versioned_and_only_names_my_toys(client, auth, db):
    fin_001, fin_004 = auth("fin-001"), auth("fin-004")
    fin_004_toys = set(db.scalars(select(Toy.toy_id).where(Toy.finisher_id == "FIN-004")))
    mine = sorted(set(db.scalars(select(Toy.toy_id).where(Toy.finisher_id == "FIN-001"))) - fin_004_toys)[0]
    empty = {"version": 0, "state": {"halts": {}, "toys": {}}}
    assert client.get("/api/case", headers=fin_001).json() == empty

    at = {"at": "2026-12-10T09:00:00Z", "by": "fin-001"}
    state = {"halts": {"SUP-014": {"halted": at}}, "toys": {mine: {"recall": at | {"suppliers": ["SUP-014"]}}}}
    saved = client.put("/api/case", json={"base_version": 0, "state": state}, headers=fin_001)
    assert saved.status_code == 200
    assert saved.json()["version"] == 1
    assert saved.json()["state"]["toys"][mine]["recall"]["suppliers"] == ["SUP-014"]
    assert client.get("/api/case", headers=fin_001).json()["version"] == 1

    # A stale save is refused, not merged.
    stale = client.put("/api/case", json={"base_version": 0, "state": {"halts": {}, "toys": {}}}, headers=fin_001)
    assert stale.status_code == 409

    # Another finisher has its own case and can't name my toys.
    assert client.get("/api/case", headers=fin_004).json() == empty
    res = client.put("/api/case", json={"base_version": 0, "state": state}, headers=fin_004)
    assert res.status_code == 404
    assert client.get("/api/case", headers=fin_004).json() == empty


AT = {"at": "2026-12-10T09:00:00Z", "by": "fin-001"}


def flag(client, headers, supplier_id):
    res = client.post(f"/api/suppliers/{supplier_id}/flag", json={"reason": "Audit report"}, headers=headers)
    assert res.status_code == 201, res.text


def save(client, headers, state, base_version=0):
    res = client.put("/api/case", json={"base_version": base_version, "state": state}, headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


def history_rows(db, finisher_id):
    return db.scalar(select(func.count()).select_from(CaseHistory).where(CaseHistory.finisher_id == finisher_id))


def test_withdrawing_one_of_two_flags_drops_only_its_halt(client, auth, db):
    fin_001 = auth("fin-001")
    flag(client, fin_001, "SUP-014")
    flag(client, fin_001, "SUP-030")
    toy = db.scalars(select(Toy.toy_id).where(Toy.finisher_id == "FIN-001").order_by(Toy.toy_id)).first()
    saved = save(
        client,
        fin_001,
        {
            "halts": {"SUP-014": {"halted": AT}, "SUP-030": {"halted": AT}},
            "toys": {toy: {"recall": AT | {"suppliers": ["SUP-014"]}}},
        },
    )

    assert client.delete("/api/suppliers/SUP-030/flag", headers=fin_001).status_code == 204
    case = client.get("/api/case", headers=fin_001).json()
    assert case["version"] == 2
    assert case["state"]["halts"] == {"SUP-014": saved["state"]["halts"]["SUP-014"]}
    assert case["state"]["toys"] == saved["state"]["toys"]


def test_withdrawing_the_last_flag_closes_the_case_and_keeps_it_in_history(client, auth, db):
    fin_001, fin_004 = auth("fin-001"), auth("fin-004")
    for headers in (fin_001, fin_004):  # both finishers flag and halt the same supplier
        flag(client, headers, "SUP-014")
        save(client, headers, {"halts": {"SUP-014": {"halted": AT}}, "toys": {}})
    before = history_rows(db, "FIN-001")

    assert client.delete("/api/suppliers/SUP-014/flag", headers=fin_001).status_code == 204
    assert client.get("/api/case", headers=fin_001).json() == {"version": 2, "state": {"halts": {}, "toys": {}}}
    assert history_rows(db, "FIN-001") == before + 1

    # The other finisher's case doesn't move.
    fin_004_case = client.get("/api/case", headers=fin_004).json()
    assert fin_004_case["version"] == 1 and list(fin_004_case["state"]["halts"]) == ["SUP-014"]
