"""Ortak giriş doğrulama tipleri. Tüm istek modelleri StrictModel'den türer."""
import re
import unicodedata
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints


class StrictModel(BaseModel):
    # extra="forbid": istemci user_id, role, is_admin gibi beklenmeyen alanlar gönderirse 422 döner
    # (mass-assignment / parametre kirliliği engeli).
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")


def _single_line(value: str) -> str:
    value = unicodedata.normalize("NFC", value)
    if _CONTROL.search(value) or any(ch in value for ch in "\r\n\t"):
        raise ValueError("Geçersiz karakter içeriyor.")
    return value


def _multi_line(value: str) -> str:
    value = unicodedata.normalize("NFC", value).replace("\r\n", "\n")
    if _CONTROL.search(value):
        raise ValueError("Geçersiz karakter içeriyor.")
    return value


def _line(min_length: int, max_length: int):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
        AfterValidator(_single_line),
    ]


def _text(min_length: int, max_length: int):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
        AfterValidator(_multi_line),
    ]


DisplayName = _line(2, 50)
Title = _line(2, 160)
Body = _text(1, 5000)
Bio = _text(0, 500)
ShortLine = _line(1, 200)
Address = _line(0, 300)
BidMessage = _text(1, 300)
ChatMessage = _text(1, 2000)
ReportReason = _text(1, 1000)

Money = Annotated[float, Field(gt=0, le=100_000_000, allow_inf_nan=False)]
PositiveId = Annotated[int, Field(gt=0, lt=2**31)]

_PHONE = re.compile(r"^\+?[0-9][0-9 ()\-]{6,19}$")


def validate_phone(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    if not _PHONE.match(value):
        raise ValueError("Geçerli bir telefon numarası gir.")
    return value


_COMMON_PASSWORDS = frozenset({
    "password", "password1", "12345678", "123456789", "1234567890", "qwerty123",
    "iloveyou", "11111111", "abc12345", "parola123", "sifre123", "admin123",
    "qwertyuiop", "letmein123", "welcome1",
})


def validate_password_strength(password: str, *, email: str | None = None, name: str | None = None) -> str:
    if not 8 <= len(password) <= 128:
        raise ValueError("Şifre 8 ile 128 karakter arasında olmalı.")
    if not re.search(r"[A-Za-zÇĞİÖŞÜçğıöşü]", password) or not re.search(r"\d", password):
        raise ValueError("Şifre en az bir harf ve bir rakam içermeli.")
    lowered = password.lower()
    if lowered in _COMMON_PASSWORDS:
        raise ValueError("Bu şifre çok yaygın; daha güçlü bir şifre seç.")
    if email and lowered == email.lower():
        raise ValueError("Şifre e-posta adresinle aynı olamaz.")
    if name and lowered == name.lower():
        raise ValueError("Şifre kullanıcı adınla aynı olamaz.")
    return password


def escape_like(value: str) -> str:
    """LIKE joker karakterlerini (%, _) etkisizleştirir; `escape="\\\\"` ile kullanılır."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
