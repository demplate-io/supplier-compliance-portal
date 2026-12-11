from app.core.security import hash_password, verify_password


def test_password_hash_round_trip():
    stored = hash_password("fairtoy")
    assert stored.startswith("pbkdf2_sha256$200000$")
    assert verify_password("fairtoy", stored)
    assert not verify_password("FairToy", stored)
    assert not verify_password("fairtoy", "garbage")
    assert hash_password("fairtoy") != stored  # salted
