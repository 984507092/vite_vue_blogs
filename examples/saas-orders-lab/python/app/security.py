"""Minimal signed fixture JWT, deliberately separate from production OIDC."""
from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import re
import time

from .errors import DomainError

ISSUER = "saas-orders-local-fixture"
AUDIENCE = "saas-orders-api"


def _encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _decode(segment: str) -> bytes:
    if not re.fullmatch(r"[A-Za-z0-9_-]+", segment):
        raise ValueError("invalid base64url")
    decoded = base64.urlsafe_b64decode(segment + "=" * (-len(segment) % 4))
    if _encode(decoded) != segment:
        raise ValueError("noncanonical base64url")
    return decoded


def _object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JWT claim")
        result[key] = value
    return result


def issue_token(subject: str, secret: bytes, *, now: int | None = None, ttl: int = 900,
                audience: str = AUDIENCE) -> str:
    """Local fixture issuer used by the trusted CLI and password-verified login."""
    if len(secret) < 32 or not re.fullmatch(r"[a-z0-9-]{1,64}", subject):
        raise ValueError("invalid signing configuration or subject")
    issued = int(time.time()) if now is None else now
    header = _encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _encode(json.dumps({"sub": subject, "iss": ISSUER, "aud": audience,
                                  "iat": issued, "exp": issued + ttl}, separators=(",", ":")).encode())
    signature = _encode(hmac.new(secret, f"{header}.{payload}".encode("ascii"), hashlib.sha256).digest())
    return f"{header}.{payload}.{signature}"


def verify_token(token: str, secret: bytes, *, now: int | None = None) -> str:
    try:
        if len(token) > 4096:
            raise ValueError("token too large")
        header, payload, signature = token.split(".")
        expected = hmac.new(secret, f"{header}.{payload}".encode("ascii"), hashlib.sha256).digest()
        if not hmac.compare_digest(expected, _decode(signature)):
            raise ValueError("bad signature")
        # JWT JSON is UTF-8. json.loads(bytes) also accepts UTF-16/32, so decode
        # strictly only after validating the original encoded signing input.
        metadata = json.loads(_decode(header).decode("utf-8", errors="strict"), object_pairs_hook=_object)
        claims = json.loads(_decode(payload).decode("utf-8", errors="strict"), object_pairs_hook=_object)
        current = int(time.time()) if now is None else now
        if metadata != {"alg": "HS256", "typ": "JWT"} or not isinstance(claims, dict):
            raise ValueError("unsupported JWT")
        if claims.get("iss") != ISSUER or claims.get("aud") != AUDIENCE:
            raise ValueError("wrong issuer or audience")
        if type(claims.get("exp")) is not int or type(claims.get("iat")) is not int:
            raise ValueError("invalid JWT time")
        if claims["exp"] <= current or claims["iat"] > current + 5 or claims["exp"] <= claims["iat"]:
            raise ValueError("expired or future JWT")
        subject = claims.get("sub")
        if not isinstance(subject, str) or not re.fullmatch(r"[a-z0-9-]{1,64}", subject):
            raise ValueError("invalid subject")
        return subject
    except (ValueError, TypeError, UnicodeError, binascii.Error):
        raise DomainError(401, "UNAUTHORIZED", "A valid unexpired Bearer token is required") from None

