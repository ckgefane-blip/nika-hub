# NIKA AI HUB
Private gateway for JAEL AI. Zero-dependency Node >=24 (node:sqlite).
Run: `npm start` → http://127.0.0.1:8317 · JAEL AI token: data/jael-ai-token.txt
Test: `npm test` · CLI: `node src/cli.js doctor|capacity|keys|serve`
Honest status: real provider capacity requires owner keys; installer unsigned until certificate; Electron packaging config included, NSIS build requires electron-builder install.

Wave 4: production connect flow (preset cards, Get free key official link,
paste key -> vault -> test -> discover -> Add model; remove/rotate keys),
catalog 45/92 verified, circuit breaker + retry budget + sticky sessions +
idempotency, Prometheus /metrics, request tracing, local-client detection/
import/repair/rollback, MCP tools at POST /mcp, i18n chrome 10 languages,
accessibility pass, Electron tray/menu/single-instance, honest update stub.

Wave 5: catalog 86/92 verified with evidence, gate packs A-M
(scripts/gates.mjs), Quality Lab scored suites + comparison, agent
profiles with enforced budgets/floors, security headers/rate-limit/
audit/redaction scan, user guide MD+PDF. Tests 157.
