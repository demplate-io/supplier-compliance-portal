from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update

from app.core.security import hash_token
from app.models import Toy, UserSession


def statuses(client, headers) -> dict[str, str]:
    return {t["toy_id"]: t["status"] for t in client.get("/api/toys", headers=headers).json()["items"]}


def test_other_finishers_toy_is_404_and_list_is_mine(client, auth, db):
    fin_004_toys = set(db.scalars(select(Toy.toy_id).where(Toy.finisher_id == "FIN-004")))
    only_fin_001 = sorted(set(db.scalars(select(Toy.toy_id).where(Toy.finisher_id == "FIN-001"))) - fin_004_toys)[0]
    fin_004 = auth("fin-004")

    res = client.get(f"/api/toys/{only_fin_001}", headers=fin_004)
    assert res.status_code == 404
    assert res.json() == {"detail": "Toy not found"}
    assert set(statuses(client, fin_004)) == fin_004_toys


def test_shared_toy_shows_each_finishers_own_price(client, auth):
    toy_001 = client.get("/api/toys/TOY-0092", headers=auth("fin-001")).json()["toy"]
    toy_004 = client.get("/api/toys/TOY-0092", headers=auth("fin-004")).json()["toy"]
    assert toy_001["retail_price_usd"] == 12.27
    assert toy_004["retail_price_usd"] == 12.36


def test_flags_dont_leak_to_other_finishers(client, auth):
    fin_001, fin_004 = auth("fin-001"), auth("fin-004")
    res = client.post("/api/suppliers/SUP-030/flag", json={"reason": "Audit report"}, headers=fin_001)
    assert res.status_code == 201

    assert statuses(client, fin_001)["TOY-0092"] == "affected"
    assert statuses(client, fin_004)["TOY-0092"] == "clear"

    # The list counts the same hit parts as the bill of materials.
    def listed(headers):
        items = client.get("/api/toys", headers=headers).json()["items"]
        return next(t for t in items if t["toy_id"] == "TOY-0092")

    bom = client.get("/api/toys/TOY-0092", headers=fin_001).json()["bom"]
    assert listed(fin_001)["flagged_part_count"] == sum(line["status"] != "clear" for line in bom) > 0
    assert listed(fin_001)["flagged_piece_count"] == sum(line["quantity"] for line in bom if line["status"] != "clear")
    assert listed(fin_004)["flagged_part_count"] == 0
    impact_004 = client.get("/api/impact", headers=fin_004).json()
    assert impact_004["flagged_suppliers"] == [] and impact_004["toys"] == []


def test_cant_clear_another_finishers_flag(client, auth):
    fin_001, fin_004 = auth("fin-001"), auth("fin-004")
    client.post("/api/suppliers/SUP-030/flag", json={"reason": "Audit report"}, headers=fin_001)

    assert client.delete("/api/suppliers/SUP-030/flag", headers=fin_004).status_code == 409
    flagged = [s["supplier_id"] for s in client.get("/api/impact", headers=fin_001).json()["flagged_suppliers"]]
    assert flagged == ["SUP-030"]


def test_no_token_is_401(client):
    assert client.get("/api/toys").status_code == 401
    assert client.get("/api/toys", headers={"Authorization": "Bearer not-a-token"}).status_code == 401


def test_expired_session_is_401_and_removed(client, auth, db):
    headers = auth("fin-001")
    token = headers["Authorization"].removeprefix("Bearer ")
    db.execute(
        update(UserSession)
        .where(UserSession.token_hash == hash_token(token))
        .values(expires_at=datetime.now(UTC) - timedelta(minutes=1))
    )
    db.commit()

    assert client.get("/api/toys", headers=headers).status_code == 401
    assert db.get(UserSession, hash_token(token), populate_existing=True) is None


def test_sessions_store_only_a_hash_of_the_token(client, auth, db):
    token = auth("fin-001")["Authorization"].removeprefix("Bearer ")
    stored = db.scalars(select(UserSession.token_hash)).all()
    assert token not in stored and hash_token(token) in stored


def test_same_401_for_unknown_user_and_wrong_password(client):
    unknown = client.post("/api/auth/login", json={"username": "nobody", "password": "fairtoy"})
    wrong = client.post("/api/auth/login", json={"username": "fin-001", "password": "nope"})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()


def test_alternatives_for_a_part_outside_my_graph_is_404(client, auth):
    # PRT-0146 is in FIN-001's toys and in none of FIN-004's.
    assert client.get("/api/parts/PRT-0146/alternatives", headers=auth("fin-001")).status_code == 200
    res = client.get("/api/parts/PRT-0146/alternatives", headers=auth("fin-004"))
    assert res.status_code == 404
    assert res.json() == {"detail": "Part not found"}
