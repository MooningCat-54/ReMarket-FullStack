"""Basit, süreç-içi kayan pencere rate limiter.

Tek süreçli dağıtım için yeterlidir. Birden fazla worker/sunucu kullanırsanız
sayaçları Redis gibi paylaşımlı bir depoya taşıyın.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from security import client_ip


class SlidingWindowLimiter:
    def __init__(self, max_calls: int, window_seconds: int):
        self.max_calls = max_calls
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque:
        hits = self._hits[key]
        while hits and hits[0] <= now - self.window:
            hits.popleft()
        if not hits:
            self._hits.pop(key, None)
            return self._hits[key]
        return hits

    def retry_after(self, key: str) -> int:
        """Limit aşıldıysa beklenecek saniye, aksi halde 0."""
        now = time.monotonic()
        with self._lock:
            hits = self._prune(key, now)
            if len(hits) >= self.max_calls:
                return max(1, int(hits[0] + self.window - now) + 1)
            return 0

    def hit(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._prune(key, now).append(now)

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()


_registry: list[SlidingWindowLimiter] = []


def _track(limiter: SlidingWindowLimiter) -> SlidingWindowLimiter:
    _registry.append(limiter)
    return limiter


def reset_all_limiters() -> None:
    for limiter in _registry:
        limiter.clear()


def _too_many(retry_after: int) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail="Çok fazla deneme yaptın. Lütfen biraz bekleyip tekrar dene.",
        headers={"Retry-After": str(retry_after)},
    )


def rate_limit(max_calls: int, window_seconds: int, scope: str):
    """Her çağrıyı sayan (istemci IP'sine göre) FastAPI bağımlılığı üretir."""
    limiter = _track(SlidingWindowLimiter(max_calls, window_seconds))

    def dependency(request: Request) -> None:
        key = f"{scope}:{client_ip(request)}"
        wait = limiter.retry_after(key)
        if wait:
            raise _too_many(wait)
        limiter.hit(key)

    return dependency


def user_rate_limit(max_calls: int, window_seconds: int, scope: str):
    """Kimliği doğrulanmış kullanıcı başına limit (IP değişse de aşılamaz)."""
    limiter = _track(SlidingWindowLimiter(max_calls, window_seconds))

    def check(user_id: int) -> None:
        key = f"{scope}:{user_id}"
        wait = limiter.retry_after(key)
        if wait:
            raise _too_many(wait)
        limiter.hit(key)

    return check


class LoginThrottle:
    """Kaba kuvvet koruması: (IP, e-posta) başına başarısız deneme sayacı."""

    def __init__(self, max_failures: int = 5, window_seconds: int = 15 * 60):
        self._limiter = _track(SlidingWindowLimiter(max_failures, window_seconds))

    @staticmethod
    def _key(ip: str, email: str) -> str:
        return f"{ip}|{email}"

    def check(self, ip: str, email: str) -> None:
        wait = self._limiter.retry_after(self._key(ip, email))
        if wait:
            raise _too_many(wait)

    def record_failure(self, ip: str, email: str) -> None:
        self._limiter.hit(self._key(ip, email))

    def reset(self, ip: str, email: str) -> None:
        self._limiter.reset(self._key(ip, email))
