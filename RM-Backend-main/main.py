import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

import config
from media import FILE_PATTERN
from routers import admin, auth, bids, catalog, conversations, products, profiles, purchase_requests, uploads
from startup import run_startup_tasks

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

run_startup_tasks()

app = FastAPI(
    title="ReMarket API",
    # Production'da API şeması/dokümantasyon yüzeyi kapalı
    docs_url="/docs" if config.DOCS_ENABLED else None,
    redoc_url="/redoc" if config.DOCS_ENABLED else None,
    openapi_url="/openapi.json" if config.DOCS_ENABLED else None,
)

@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    # Varsayılan işleyici girdiyi ("input") yanıta yansıtır: NaN gibi değerlerde serileştirme çöküp 500 üretir
    # ve hassas alanlar (ör. şifre) hata gövdesinde geri döner. Yalnızca alan yolu + mesaj dönülür.
    errors = [
        {"loc": list(error.get("loc", ())), "msg": str(error.get("msg", "Geçersiz değer.")), "type": error.get("type")}
        for error in exc.errors()
    ]
    return JSONResponse({"detail": errors}, status_code=422)


_DOC_PATHS = ("/docs", "/redoc", "/openapi.json")


@app.middleware("http")
async def security_middleware(request: Request, call_next):
    # İstek gövdesi boyut sınırı (Content-Length üzerinden erken ret)
    declared = request.headers.get("content-length")
    if declared and declared.isdigit():
        is_upload = request.url.path.startswith("/api/uploads/")
        limit = config.MAX_UPLOAD_BYTES + 512 * 1024 if is_upload else config.MAX_JSON_BODY_BYTES
        if int(declared) > limit:
            return JSONResponse({"detail": "İstek gövdesi çok büyük."}, status_code=413)

    response = await call_next(request)

    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
    if not request.url.path.startswith(_DOC_PATHS):
        response.headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
    if config.IS_PRODUCTION:
        response.headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
    # Kişisel/oturumlu yanıtlar paylaşımlı önbelleklere ve tarayıcı geçmişine yazılmasın
    if request.url.path.startswith(("/api/", "/profiles")):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


# Katman sırası: en son eklenen en dışta çalışır. CORS en dışta olmalı ki
# 413/400 gibi erken hata yanıtları da CORS başlıklarını taşısın.
if config.ALLOWED_HOSTS:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.ALLOWED_HOSTS)

# CORS: yalnızca açıkça izin verilen origin'ler, metotlar ve başlıklar.
# (Eski yapılandırma allow_origins=["*"] + allow_credentials=True idi.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token", "X-Requested-With"],
    expose_headers=["X-Error-Code", "Retry-After"],
    max_age=600,
)

app.include_router(auth.router)
app.include_router(auth.legacy_router)
app.include_router(products.router)
app.include_router(purchase_requests.router)
app.include_router(profiles.router)
app.include_router(bids.router)
app.include_router(conversations.router)
app.include_router(admin.router)
app.include_router(uploads.router)
app.include_router(catalog.router)


class SafeStaticFiles(StaticFiles):
    """Yalnızca yükleme akışının ürettiği dosya adı kalıbına uyan görselleri sunar."""

    async def get_response(self, path: str, scope):
        if not FILE_PATTERN.match(path):
            raise HTTPException(status_code=404)
        response = await super().get_response(path, scope)
        response.headers["X-Content-Type-Options"] = "nosniff"
        # Dosya bir şekilde belge olarak açılsa bile hiçbir şey çalıştıramaz
        response.headers["Content-Security-Policy"] = "default-src 'none'; style-src 'none'; sandbox"
        # Frontend farklı origin'den <img> ile yükleyebilsin
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


app.mount("/uploads", SafeStaticFiles(directory=config.UPLOAD_ROOT), name="uploads")
