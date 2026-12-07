from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import Field, field_validator
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
import re
import unicodedata

import config
from database import get_db
from deps import get_current_user
import models
from rate_limit import user_rate_limit
from schemas import StrictModel, escape_like, _line, _text


router = APIRouter(prefix="/api/catalog", tags=["Catalog"])


catalog_create_limit = user_rate_limit(15, 60 * 60, "catalog-create")


class CatalogModelCreate(StrictModel):
    name: _line(1, 120)
    category: str
    brand: _line(0, 80) | None = None
    variant: _line(0, 80) | None = None
    mpn: _line(0, 80) | None = None
    gtin: _line(0, 32) | None = None
    aliases: _line(0, 300) | None = None
    specifications: _text(0, 2000) | None = None

    @field_validator("category")
    @classmethod
    def _category(cls, value):
        if value not in config.ALLOWED_CATEGORIES:
            raise ValueError("Geçersiz kategori.")
        return value

#ön yüzde görülücek olan kategoriler ve onlara ait önceden yazdığım json verisi
SEED_MODELS = [
    ("Apple", "iPhone 15", "phone", '{"storage":"128 GB","screen":"6.1 inç"}'),
    ("Apple", "iPhone 15 Pro", "phone", '{"storage":"128 GB","screen":"6.1 inç"}'),
    ("Samsung", "Galaxy S24", "phone", '{"storage":"256 GB","screen":"6.2 inç"}'),
    ("Apple", "MacBook Air M2", "laptop", '{"processor":"Apple M2","storage":"256 GB"}'),
    ("Lenovo", "ThinkPad T14", "laptop", '{"processor":"Intel","screen":"14 inç"}'),
    ("NVIDIA", "GeForce RTX 4070", "gpu", '{"memory":"12 GB"}'),
    ("NVIDIA", "GeForce RTX 4070 Super", "gpu", '{"memory":"12 GB"}'),
    ("AMD", "Ryzen 7 7800X3D", "cpu", '{"socket":"AM5"}'),
    ("Sony", "PlayStation 5", "game-console", '{"storage":"825 GB"}'),
    ("Microsoft", "Xbox Series X", "game-console", '{"storage":"1 TB"}'),
]

#kategori varsa doğrulanmış eğer devam et yoksa yenisini ekle
def ensure_catalog_seed(db: Session) -> None:
    for brand, name, category, specifications in SEED_MODELS:
        existing = (
            db.query(models.ProductModel)
            .filter(
                models.ProductModel.category == category,
                models.ProductModel.brand.ilike(brand),
                models.ProductModel.name.ilike(name),
            )
            .first()
        )
        if existing:
            existing.normalized_name = normalize_model_name(f"{brand} {name}")
            existing.verified = True
            existing.specifications = existing.specifications or specifications
        else:
            db.add(models.ProductModel(
                brand=brand,
                name=name,
                category=category,
                specifications=specifications,
                normalized_name=normalize_model_name(f"{brand} {name}"),
                verified=True,
            ))
    db.commit()

#model ismini traşlama
def normalize_model_name(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    normalized = "".join(character for character in normalized if not unicodedata.combining(character))
    normalized = normalized.lower().replace("-", " ").replace("_", " ")
    normalized = re.sub(r"[^\w\s]", " ", normalized)
    normalized = re.sub(r"\s+", " ", normalized).strip()
    return normalized

#modelleri getirme
@router.get("/models")
def get_catalog_models(
    category: str | None = Query(default=None, max_length=40),
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
):
    # Seed artık başlangıçta yapılır (GET isteği veritabanına yazmamalı).
    query = db.query(models.ProductModel)
    if category:
        query = query.filter(models.ProductModel.category == category)
    if q and q.strip():
        # LIKE joker karakterleri (% ve _) kaçırılır: kullanıcı girdisi desen olarak yorumlanmaz.
        search = f"%{escape_like(q.strip())}%"
        clauses = [
            models.ProductModel.brand.ilike(search, escape="\\"),
            models.ProductModel.name.ilike(search, escape="\\"),
            models.ProductModel.variant.ilike(search, escape="\\"),
            models.ProductModel.mpn.ilike(search, escape="\\"),
            models.ProductModel.aliases.ilike(search, escape="\\"),
        ]
        normalized_q = normalize_model_name(q)
        # Normalize edilmiş sorgu boşsa ("%" gibi) "%%" deseni her kaydı eşleştirirdi; bu yüzden atlanır.
        if normalized_q:
            clauses.append(models.ProductModel.normalized_name.ilike(f"%{escape_like(normalized_q)}%", escape="\\"))
        query = query.filter(or_(*clauses))
    models_list = (
        query.order_by(models.ProductModel.brand.asc(), models.ProductModel.name.asc())
        .limit(200)
        .all()
    )
    return [
        {
            "id": item.id,
            "brand": item.brand,
            "name": item.name,
            "variant": item.variant,
            "mpn": item.mpn,
            "gtin": item.gtin,
            "aliases": item.aliases,
            "verified": bool(item.verified),
            "category": item.category,
            "specifications": item.specifications,
        }
        for item in models_list
    ]

#yeni model ekleme
@router.post("/models")
def create_catalog_model(
    data: CatalogModelCreate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name = data.name.strip()
    category = data.category.strip()
    if not name or not category:
        raise HTTPException(status_code=422, detail="Model adı ve kategori zorunludur.")

    # ilike(name) yerine birebir (büyük/küçük harf duyarsız) eşleşme: kullanıcı girdisindeki % / _ joker olmaz.
    existing = (
        db.query(models.ProductModel)
        .filter(
            models.ProductModel.category == category,
            func.lower(models.ProductModel.name) == name.lower(),
        )
        .first()
    )
    if existing:
        return {
            "id": existing.id,
            "brand": existing.brand,
            "name": existing.name,
            "variant": existing.variant,
            "mpn": existing.mpn,
            "gtin": existing.gtin,
            "aliases": existing.aliases,
            "verified": bool(existing.verified),
            "category": existing.category,
            "specifications": existing.specifications,
        }

    catalog_create_limit(user.id)
    brand = (data.brand or "Bilinmeyen marka").strip()
    model = models.ProductModel(
        brand=brand,
        name=name,
        variant=data.variant,
        mpn=data.mpn,
        gtin=data.gtin,
        normalized_name=normalize_model_name(f"{brand} {name} {data.variant or ''}"),
        aliases=data.aliases,
        verified=False,
        category=category,
        specifications=data.specifications,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return {
        "id": model.id,
        "brand": model.brand,
        "name": model.name,
        "variant": model.variant,
        "mpn": model.mpn,
        "gtin": model.gtin,
        "aliases": model.aliases,
        "verified": bool(model.verified),
        "category": model.category,
        "specifications": model.specifications,
    }
