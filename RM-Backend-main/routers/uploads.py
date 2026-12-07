import io
import logging
import os
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from PIL import Image, ImageOps, UnidentifiedImageError

import config
import models
from deps import get_current_user
from media import KIND_FOLDERS
from rate_limit import user_rate_limit

logger = logging.getLogger("remarket.security")
router = APIRouter(prefix="/api/uploads", tags=["Uploads"])

upload_limit = user_rate_limit(20, 10 * 60, "upload")

# Beyaz liste: tespit edilen GERÇEK biçim -> uzantı. İstemcinin bildirdiği Content-Type/dosya adı dikkate alınmaz.
FORMAT_EXTENSIONS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}
Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS  # decompression bomb koruması


def _reject(status_code: int, detail: str) -> HTTPException:
    return HTTPException(status_code=status_code, detail=detail)


def sanitize_image(data: bytes) -> tuple[bytes, str]:
    """Görseli doğrular ve YENİDEN KODLAR. Metadata (EXIF/GPS), polyglot ve gömülü payload'lar atılır."""
    try:
        with Image.open(io.BytesIO(data)) as probe:
            image_format = probe.format
            width, height = probe.size
            probe.verify()
        if image_format not in FORMAT_EXTENSIONS:
            raise _reject(415, "Yalnızca JPG, PNG veya WebP dosyaları yüklenebilir.")
        if width * height > config.MAX_IMAGE_PIXELS:
            raise _reject(413, "Görsel çözünürlüğü çok yüksek.")

        with Image.open(io.BytesIO(data)) as image:
            image = ImageOps.exif_transpose(image)
            image.load()
            image.thumbnail((config.MAX_IMAGE_SIDE, config.MAX_IMAGE_SIDE))

            output = io.BytesIO()
            if image_format == "JPEG":
                image.convert("RGB").save(output, "JPEG", quality=88, optimize=True)
            elif image_format == "PNG":
                image.save(output, "PNG", optimize=True)
            else:
                image.save(output, "WEBP", quality=88)
            return output.getvalue(), FORMAT_EXTENSIONS[image_format]
    except HTTPException:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError):
        raise _reject(400, "Geçerli bir görsel dosyası değil.")


@router.post("/{kind}")
async def upload_image(
    kind: str,
    file: UploadFile = File(...),
    user: models.Profile = Depends(get_current_user),
):
    if kind not in KIND_FOLDERS:
        raise _reject(400, "Geçersiz görsel türü.")
    if kind == "banner" and not user.is_corporate:
        raise _reject(403, "Kapak görseli yalnızca kurumsal hesaplar için yüklenebilir.")
    upload_limit(user.id)

    # Akışlı okuma: sınır aşılır aşılmaz bırak (devasa dosyayı belleğe alma).
    chunks: list[bytes] = []
    total = 0
    while chunk := await file.read(64 * 1024):
        total += len(chunk)
        if total > config.MAX_UPLOAD_BYTES:
            raise _reject(413, "Görsel boyutu 5 MB'den küçük olmalıdır.")
        chunks.append(chunk)
    if total == 0:
        raise _reject(400, "Boş dosya yüklenemez.")

    clean_bytes, extension = await run_in_threadpool(sanitize_image, b"".join(chunks))

    folder = KIND_FOLDERS[kind]
    target_folder = config.UPLOAD_ROOT / folder
    target_folder.mkdir(parents=True, exist_ok=True)
    # Dosya adı tamamen sunucu üretimi (tahmin edilemez, path traversal imkânsız)
    filename = f"{uuid4().hex}{extension}"
    target = target_folder / filename
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
    with os.fdopen(fd, "wb") as handle:
        handle.write(clean_bytes)

    logger.info("upload user=%s kind=%s file=%s bytes=%s", user.id, kind, filename, len(clean_bytes))
    return {
        "url": f"{config.PUBLIC_BASE_URL}/uploads/{folder}/{filename}",
        "filename": filename,
    }
