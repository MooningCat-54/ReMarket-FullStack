"""Yüklenen görsellere referans veren URL'lerin doğrulanması ve çıktıya güvenli dönüştürülmesi."""
import re
from urllib.parse import urlparse

import config

KIND_FOLDERS = {"product": "products", "avatar": "avatars", "banner": "banners"}
FILE_PATTERN = re.compile(r"^(products|avatars|banners)/([0-9a-f]{32})\.(jpg|png|webp)$")
_PATH_PATTERN = re.compile(r"^/uploads/(products|avatars|banners)/([0-9a-f]{32})\.(jpg|png|webp)$")


def _extract_path(url: str) -> str | None:
    parsed = urlparse(url)
    if parsed.query or parsed.fragment or parsed.params:
        return None
    if parsed.scheme or parsed.netloc:
        base = urlparse(config.PUBLIC_BASE_URL)
        if (parsed.scheme, parsed.netloc) != (base.scheme, base.netloc):
            return None  # harici URL (izleme pikseli, javascript:, data: vb.) kabul edilmez
    return parsed.path


def normalize_media_input(url: str | None, kind: str) -> str | None:
    """İstemciden gelen görsel URL'sini doğrular; yalnızca sunucuya yüklenmiş dosya kabul edilir.

    DB'ye göreli yol (/uploads/<klasör>/<dosya>) yazılır. Geçersizse ValueError.
    """
    if url is None or url == "":
        return None
    path = _extract_path(url)
    match = _PATH_PATTERN.match(path) if path else None
    if not match:
        raise ValueError("Geçersiz görsel adresi. Yalnızca yüklenen görseller kullanılabilir.")
    folder, name, ext = match.groups()
    if folder != KIND_FOLDERS[kind]:
        raise ValueError("Görsel bu alan için yüklenmemiş.")
    if not (config.UPLOAD_ROOT / folder / f"{name}.{ext}").is_file():
        raise ValueError("Görsel bulunamadı. Lütfen yeniden yükle.")
    return path


def public_media_url(stored: str | None) -> str | None:
    """DB'deki değeri istemciye güvenli mutlak URL olarak döner.

    Eski kayıtlardaki mutlak (http://localhost:8000/...) değerler normalize edilir;
    kalıpla eşleşmeyen (harici/şüpheli) değerler hiç döndürülmez.
    """
    if not stored:
        return None
    path = _extract_path(stored)
    if not path or not _PATH_PATTERN.match(path):
        return None
    return f"{config.PUBLIC_BASE_URL}{path}"
