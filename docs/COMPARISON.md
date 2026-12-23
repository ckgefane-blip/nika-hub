# Comparison vs FreeLLMAPI (evidence-based, updated Wave 5 2026-12-19)

| Field | FreeLLMAPI (studied) | NIKA AI HUB (this build) |
|---|---|---|
| Providers/catalog | 87 claimed, maintainer signed catalog, free installs delayed ~30 days vs premium same-day | 92 presets, 86 verified against official docs with recorded evidence (source+date+quota as stated), 6 Setup needed with dated reasons; no paywall, no delay, owner-approved Add model |
| Capacity claim | "10.1B tokens/month" listed-capacity sum (keys at all providers, pool double-counting) | Honest L1-L8 ledger, anti-double-count rules, counter = verified pools only; no headline billions claimed |
| Discovery | Catalog feed only | Watchers: catalog 12h, provider /models 1h, official pages 24h -> evidence proposals -> owner Add model -> dropdown |
| Routing/reliability | Bandit x headroom, 4-window quota, cooldown, hedging, degraded, fusion | Bandit+UCB persisted, draw order free->expiring->paid->local, circuit breaker, retry budget, hedging, degraded, sticky, idempotency, fusion, compression |
| Privacy/money law | Local-first single user | Classification default confidential, local-only fail-closed, $0 paid ceiling never silent, per-client budgets/floors enforced |
| Clients | Dashboard/desktop/CLI | Local Clients registry (Studio #1 native, detect/import/repair/rollback), MCP tools, binding Studio contract |
| Quality | Hand-ranked intelligence | Quality Lab measured eval suites + comparison table; unmeasured labelled |
| Proof status | Shipped product, real users | Tests mock-upstream (see docs/GATES-A-M.md); real provider proof pending owner entering keys in app; unsigned portable zip, NSIS/signing pending |

Behind honestly: real-key live capacity proof, catalog live freshness at scale,
signed installer, Studio-side integration (Claude). Ahead: honesty law,
discovery+approval, expiry harvesting, privacy/$0 enforcement, measured quality.
