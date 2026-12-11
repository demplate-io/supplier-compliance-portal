import argparse

from sqlalchemy import inspect, text

from app.core.config import settings
from app.core.db import SessionLocal, create_database_if_missing, engine, reset_schema
from app.importer.demo import seed_demo
from app.importer.load_csv import import_all


def has_data() -> bool:
    if not inspect(engine).has_table("finishers"):
        return False
    with engine.connect() as conn:
        return bool(conn.scalar(text("SELECT EXISTS (SELECT 1 FROM finishers)")))


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.importer")
    parser.add_argument("--demo", action="store_true", help="also seed the demo case for fin-001")
    parser.add_argument("--if-empty", action="store_true", help="skip when the database already has data")
    args = parser.parse_args()

    create_database_if_missing(engine)
    if args.if_empty and has_data():
        print("The database already has data: kept as it is (python dev.py --reset re-imports).")
        return
    reset_schema(engine)
    with SessionLocal() as db:
        report = import_all(db, settings.data_dir)
        demo = seed_demo(db) if args.demo else []
    print(f"Imported {settings.data_dir} into {engine.url.render_as_string(hide_password=True)}")
    for line in report.lines() + demo:
        print(line)


if __name__ == "__main__":
    main()
