# NIKA AI HUB — Gate Evidence Packs A–M

Generated 2026-12-19T10:04:58.450Z by `node scripts/gates.mjs --run`.
Test run: exit 0, 157 PASS, 0 FAIL.

Status law: PASS = automated evidence exists (mock upstream labelled); BLOCKED ≠ passed;
real-key gates stay blocked until the owner enters provider keys in the app.

| Gate | Scope | Evidence in tests | Status |
|---|---|---|---|
| A | Foundations & contract (schema, health, capabilities, OpenAPI) | healthz; capabilities default confidential | PASS |
| B | Auth, vault, classification fail-closed, $0 paid ceiling | unauthorized 401; classification; paid | PASS |
| C | Catalog & connect flow (92 presets, owner-entered keys) | connect presets 92; connect good key | PASS (mock upstream); live provider proof BLOCKED — owner enters real keys in app |
| D | Discovery & Add model → dropdown | discover proposals; added model in dropdown | PASS (mock upstream) |
| E | Capacity ledger L1-L8, quota, expiry harvesting | ledger; expiry | PASS (mock upstream) |
| F | Routing, bandit, failover, circuit, retry budget | circuit; sticky; idempotency | PASS (mock upstream) |
| G | Streaming, attribution, cancellation | attribution; cancel | PASS (mock upstream) |
| H | Local Clients & Studio contract (Hub side) | mcp | PASS Hub side; Studio side BLOCKED — Claude integration |
| I | Quality Lab measured scoring & comparison | quality run scored; comparison table measured | PASS (mock upstream) |
| J | Console UI 13 grouped Orbit pages | i18n; a11y | PASS |
| K | Capacity delivery: expiry drawn/alerted, free exhaustion failover, paid never over cap | expiry; budget enforced | PASS (mock); real-pool delivery BLOCKED — real keys |
| L | Discovery timeliness: proposal within one watcher cycle | watcher | PASS (mock); live official-page cycle BLOCKED — real keys/network terms |
| M | Dropdown truth: every model answers probe, counter = verified pools | dropdown; catalog 92 | PARTIAL — mock probe PASS; real-model probe BLOCKED — real keys |

## Blocked items (honest)

- Real provider-key live proof (Gates C/K/L/M live legs): owner registers free accounts and enters keys in Providers & Keys — keys are never hardcoded or sent in chat.
- JAEL AI side of Gate H: Claude integrates Studio against the binding spec; Hub side is complete.
- Signed NSIS installer: needs Authenticode certificate + Windows build tooling; portable zip is the current deliverable.
