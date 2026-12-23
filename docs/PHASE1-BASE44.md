# Phase 1 — Base44 live wiring + rc.36 (2026-12-22)

Base44 UI preserved exactly (public/base44 parts untouched); all wiring in
gateway-api-live.js capture layer + src/base44.js live data layer.

## Wired live
- Connect/Add popup: provider search -> key -> Connect & show models
  (real /api/connect, models roll out in popup) -> select -> Add selected
  (bulk proposals). Manual Add model -> /api/models/manual (tested first).
- Discovery Add/Dismiss/refresh -> proposals API.
- Clients: Connect (user click only), Disconnect (original restored),
  token create/revoke, Add client (Detected), Test = real-traffic verified.
  Claude Desktop truthful manual Gateway, never config-written.
- Routing: per-agent checkbox toggle + Select all/Clear all apply only
  user-ticked agents; paid ceiling saved to backend.
- Reset/remove-all -> reset-to-default; language 10 (en ru yo ar fr es pt
  de hi zh), System theme; Sample/Simulated labels relabelled Live.
- Classification per-client user-decided, default internal; explicit
  confidential/restricted + PII still local-only fail-closed.
- Cloudflare discovery via ai/models/search (no /v1/models there).
- Custom client disconnect/reconnect fallback (revoke/enable).

## Proof (disposable, fake upstream)
Connect google -> 2 pending -> Add 1 (1 remaining) -> chat requesting
openrouter/anthropic/claude-haiku-5.5 -> 200 google/good-1 cost $0 ->
queue active green -> client add -> toggle off 200 revoked.
Screenshot: ui-proof/base44-phase1-overview.png (live activity 200).
Full suite: npm test exit 0, 1171 PASS (wave54 17/17).
