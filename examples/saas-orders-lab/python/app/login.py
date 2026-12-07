"""Local password login. This is not an IdP, account registration or SSO service."""
from collections import deque
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import threading
import time

from .errors import DomainError
from .security import issue_token
from .storage import Store

FIXTURE_USERS = ("buyer-a", "buyer-b", "warehouse-a")
SCRYPT_N, SCRYPT_R, SCRYPT_P = 32768, 8, 3
SCRYPT_MAXMEM = 64 * 1024 * 1024
TOKEN_SECONDS = 600


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=SCRYPT_N,
                            r=SCRYPT_R, p=SCRYPT_P, dklen=32, maxmem=SCRYPT_MAXMEM)
    return "$".join(("scrypt", str(SCRYPT_N), str(SCRYPT_R), str(SCRYPT_P),
                     salt.hex(), digest.hex()))


def verify_password(password: str, encoded: str) -> bool:
    # Only server-created, fixed-cost hashes are accepted. A corrupt row cannot
    # supply unbounded scrypt work parameters.
    try:
        algorithm, n, r, p, salt_hex, digest_hex = encoded.split("$")
        if (algorithm, n, r, p) != ("scrypt", "32768", "8", "3"):
            return False
        salt, expected = bytes.fromhex(salt_hex), bytes.fromhex(digest_hex)
        if len(salt) != 16 or len(expected) != 32:
            return False
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=SCRYPT_N,
                                r=SCRYPT_R, p=SCRYPT_P, dklen=32, maxmem=SCRYPT_MAXMEM)
        return hmac.compare_digest(actual, expected)
    except (ValueError, UnicodeError):
        return False


def demo_password_location(store: Store) -> Path:
    return Path(os.environ.get("SAAS_ORDERS_LOGIN_FILE", store.filename.parent / "demo-login.json")).resolve()


def initialize_credentials(store: Store, filename: Path) -> None:
    """Trusted CLI initialization only. Never expose this function over HTTP."""
    filename = filename.resolve()
    filename.parent.mkdir(parents=True, exist_ok=True)
    with store.connect() as conn:
        existing = conn.execute("SELECT count(*) FROM login_credentials").fetchone()[0]
    if not filename.exists() and existing:
        raise RuntimeError("Login hashes already exist but the local password file is missing; restore the original file, do not silently reset credentials")
    try:
        descriptor = os.open(filename, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        pass
    else:
        document = {"usernames": list(FIXTURE_USERS), "password": secrets.token_urlsafe(24),
                    "purpose": "Local learning fixture only; do not publish or reuse"}
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            json.dump(document, output, ensure_ascii=False, indent=2)
            output.write("\n")
            output.flush()
            os.fsync(output.fileno())
    document = json.loads(filename.read_text(encoding="utf-8"))
    password = document.get("password")
    if not isinstance(password, str) or not 16 <= len(password) <= 128:
        raise RuntimeError("The local demo password file is invalid; credentials were not reset")
    # Compute missing hashes outside the write transaction. Each account has its
    # own random salt even though the local demonstration shares one password.
    with store.connect() as conn:
        present = {row[0] for row in conn.execute("SELECT username FROM login_credentials")}
    additions = [(user, user, hash_password(password)) for user in FIXTURE_USERS if user not in present]
    with store.transaction() as conn:
        conn.executemany("INSERT OR IGNORE INTO login_credentials(user_id,username,password_hash) VALUES(?,?,?)", additions)


class LoginBudget:
    """Constant-size, per-application limits, deliberately not distributed policy."""
    def __init__(self, *, max_failures=5, window_seconds=60, maximum_parallel=2, clock=time.monotonic):
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self.maximum_parallel = maximum_parallel
        self.clock = clock
        self.failures = deque()
        self.active = 0
        self.lock = threading.Lock()

    def enter(self) -> None:
        with self.lock:
            now = self.clock()
            while self.failures and self.failures[0] <= now - self.window_seconds:
                self.failures.popleft()
            # Reserve possible failures for in-flight verifications too.
            if len(self.failures) + self.active >= self.max_failures:
                raise DomainError(429, "LOGIN_RATE_LIMIT", "Login budget exhausted; retry later")
            if self.active >= self.maximum_parallel:
                raise DomainError(429, "LOGIN_BUSY", "Login verification is busy; retry later")
            self.active += 1

    def leave(self, *, failed: bool) -> None:
        with self.lock:
            self.active -= 1
            if failed:
                self.failures.append(self.clock())


class LoginService:
    def __init__(self, store: Store, secret: bytes):
        self.store, self.secret = store, secret
        self.budget = LoginBudget()
        # Unknown accounts still perform one fixed-cost KDF. This reduces an
        # obvious account-existence timing shortcut; it is not constant-time HTTP.
        self.dummy_hash = hash_password(secrets.token_urlsafe(24))

    def login(self, username: str, password: str) -> dict:
        self.budget.enter()
        failed = False
        try:
            with self.store.connect() as conn:
                row = conn.execute("""SELECT c.user_id,c.username,c.password_hash,u.active
                    FROM login_credentials c JOIN users u ON u.id=c.user_id
                    WHERE c.username=?""", (username,)).fetchone()
            valid = verify_password(password, row["password_hash"] if row else self.dummy_hash)
            if row is None or not valid or row["active"] != 1:
                failed = True
                raise DomainError(401, "INVALID_CREDENTIALS", "Invalid username or password")
            return {"accessToken": issue_token(row["user_id"], self.secret, ttl=TOKEN_SECONDS),
                    "tokenType": "Bearer", "expiresIn": TOKEN_SECONDS,
                    "user": {"id": row["user_id"], "username": row["username"]}}
        finally:
            self.budget.leave(failed=failed)
