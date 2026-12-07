import re

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, sessionmaker

from config import DATABASE_URL

SQLALCHEMY_DATABASE_URL = DATABASE_URL

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)


@event.listens_for(Engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _):
    # SQLite'ta FOREIGN KEY / ON DELETE CASCADE varsayılan olarak KAPALIDIR.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


_IDENTIFIER = re.compile(r"^[a-z_][a-z0-9_]*$")

#eklenip silinen satırlar için hata vermesin diye
def upgrade_existing_schema():
    additions = {
        "profiles": {
            "is_active": "BOOLEAN NOT NULL DEFAULT 1",
            "store_address": "VARCHAR",
            "role": "VARCHAR NOT NULL DEFAULT 'user'",
            "token_version": "INTEGER NOT NULL DEFAULT 0",
        },
        "products": {
            "original_model_id": "INTEGER REFERENCES product_models(id) ON DELETE SET NULL",
            "condition": "VARCHAR",
            "admin_blocked": "BOOLEAN NOT NULL DEFAULT 0",
        },
        "bids": {"status": "VARCHAR NOT NULL DEFAULT 'pending'"},
        "conversations": {"request_id": "INTEGER REFERENCES purchase_requests(id) ON DELETE SET NULL"},
        "messages": {"conversation_id": "INTEGER REFERENCES conversations(id) ON DELETE CASCADE"},
        "product_models": {
            "variant": "TEXT",
            "mpn": "TEXT",
            "gtin": "TEXT",
            "normalized_name": "TEXT",
            "aliases": "TEXT",
            "verified": "BOOLEAN NOT NULL DEFAULT 0",
        },
    }

    with engine.begin() as connection:
        inspector = inspect(connection)
        for table_name, columns in additions.items():
            # Değerler sabit sözlükten gelir; yine de kimlik doğrulaması ile enjeksiyon yüzeyi kapatılır.
            if not _IDENTIFIER.match(table_name):
                raise ValueError(f"Geçersiz tablo adı: {table_name}")
            existing_columns = {column["name"] for column in inspector.get_columns(table_name)}
            for column_name, column_definition in columns.items():
                if not _IDENTIFIER.match(column_name):
                    raise ValueError(f"Geçersiz kolon adı: {column_name}")
                if column_name not in existing_columns:
                    connection.execute(
                        text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_definition}")
                    )
