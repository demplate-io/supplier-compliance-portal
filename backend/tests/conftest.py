import os
from collections.abc import Callable, Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, delete
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.core.db import get_db, reset_schema
from app.importer.load_csv import ImportReport, import_all
from app.main import app
from app.models import Case, CaseHistory, SupplierFlag, UserSession

TEST_DB_URL = os.environ.get(
    "FAIRTOY_TEST_DB_URL",
    "postgresql+psycopg://fairtoy:fairtoy@localhost:5432/fairtoy_test",
)


@pytest.fixture(scope="session")
def imported() -> Iterator[tuple[Engine, ImportReport]]:
    eng = create_engine(TEST_DB_URL)
    try:
        eng.connect().close()
    except OperationalError:
        pytest.skip("Postgres isn't reachable: run `docker compose up -d` in the repo root")
    reset_schema(eng)
    with Session(eng) as db:
        report = import_all(db, settings.data_dir)
    yield eng, report
    eng.dispose()


@pytest.fixture(scope="session")
def engine(imported: tuple[Engine, ImportReport]) -> Engine:
    return imported[0]


@pytest.fixture(scope="session")
def import_report(imported: tuple[Engine, ImportReport]) -> ImportReport:
    return imported[1]


@pytest.fixture
def db(engine: Engine) -> Iterator[Session]:
    with Session(engine) as session:
        yield session


@pytest.fixture
def client(engine: Engine) -> Iterator[TestClient]:
    TestSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def test_db() -> Iterator[Session]:
        with TestSession() as session:
            yield session

    app.dependency_overrides[get_db] = test_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    with engine.begin() as conn:  # each test starts clean
        conn.execute(delete(CaseHistory))
        conn.execute(delete(Case))
        conn.execute(delete(SupplierFlag))
        conn.execute(delete(UserSession))


@pytest.fixture
def auth(client: TestClient) -> Callable[[str], dict[str, str]]:
    """auth("fin-001") -> headers with a fresh bearer token for that demo user."""

    def login(username: str) -> dict[str, str]:
        res = client.post("/api/auth/login", json={"username": username, "password": "fairtoy"})
        assert res.status_code == 200, res.text
        return {"Authorization": f"Bearer {res.json()['token']}"}

    return login
