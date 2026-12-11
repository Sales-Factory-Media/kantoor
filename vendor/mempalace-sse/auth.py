"""
Bearer-token check for the MemPalace MCP server.

Written as plain ASGI middleware (not Starlette's BaseHTTPMiddleware) because
BaseHTTPMiddleware buffers responses, which breaks SSE and streamed MCP replies.

Tokens come from MEMPALACE_TOKENS (comma-separated, so each client group can
get its own token and be revoked on its own). When no tokens are set the check
is off — that keeps the local docker-compose setup working unchanged.
"""

import hmac
import logging

logger = logging.getLogger("mempalace-sse.auth")

# Paths that answer without a token (uptime checks only — no palace data).
PUBLIC_PATHS = frozenset({"/healthz"})


def parse_tokens(raw: str | None) -> list[str]:
    if not raw:
        return []
    return [t.strip() for t in raw.split(",") if t.strip()]


def token_is_valid(header_value: str | None, tokens: list[str]) -> bool:
    if not header_value:
        return False
    scheme, _, presented = header_value.partition(" ")
    if scheme.lower() != "bearer" or not presented:
        return False
    presented_bytes = presented.strip().encode()
    # Compare against every token without stopping early, so the response
    # time does not reveal which token (if any) was close.
    matched = False
    for token in tokens:
        if hmac.compare_digest(presented_bytes, token.encode()):
            matched = True
    return matched


class BearerAuthMiddleware:
    def __init__(self, app, tokens: list[str]):
        self.app = app
        self.tokens = tokens

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not self.tokens or scope.get("path") in PUBLIC_PATHS:
            await self.app(scope, receive, send)
            return

        auth_header = None
        for name, value in scope.get("headers", []):
            if name == b"authorization":
                auth_header = value.decode("latin-1")
                break

        if token_is_valid(auth_header, self.tokens):
            await self.app(scope, receive, send)
            return

        client = scope.get("client") or ("?", 0)
        logger.warning("Rejected request to %s from %s (bad or missing token)", scope.get("path"), client[0])
        await send({
            "type": "http.response.start",
            "status": 401,
            "headers": [
                (b"content-type", b"application/json"),
                (b"www-authenticate", b'Bearer realm="mempalace"'),
            ],
        })
        await send({"type": "http.response.body", "body": b'{"error":"unauthorized"}'})
