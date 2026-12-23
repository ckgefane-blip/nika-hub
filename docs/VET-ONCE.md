# Vet once — NIKA AI HUB 1.0.0-rc.1 (Wave 6, final polish)

Owner vets the complete app once. Every owner box needs real evidence on
your PC; mock-upstream test results do not tick owner boxes.
Blocked ≠ passed, anywhere in this pack.

## Plan mapping — 202 tasks, done vs blocked (assessed 2026-12-19)

Counts are an evidence-based assessment against the locked
Implementation Plan (P0 20, P1 24, P2 30, P3 32, P4 34, P5 34, P6 28),
not a per-task audit signature. "Done" = implemented and covered by
automated tests and/or recorded evidence (mock upstream labelled).
"Blocked" = needs an owner input, JAEL AI side, or Windows
build/signing tooling — honestly not claimed.

| Phase | Plan tasks | Done | Blocked | Blocked items |
|---|---|---|---|---|
| P0 Foundations | 20 | 20 | 0 | — |
| P1 Catalog & Keys | 24 | 23 | 1 | Real provider-key live proof (owner enters keys in app) |
| P2 Capacity + Discovery | 30 | 29 | 1 | Live discovery/capacity proof on real accounts (same keys) |
| P3 Routing & Reliability | 32 | 32 | 0 | — (mock-upstream proof; real-provider legs in P1/P2) |
| P4 Console UI | 34 | 34 | 0 | — (incl. Wave 6 first-run wizard) |
| P5 JAEL AI Integration | 34 | 24 | 10 | JAEL AI side: the 10 integration gates run against real JAEL AI |
| P6 Release | 28 | 24 | 4 | NSIS .exe build (Windows machine), Authenticode signing (owner certificate), owner vet-once run, real-capacity comparison leg |
| **Total** | **202** | **186** | **16** | |

Catalog: **87/92 presets verified** with recorded official-doc evidence;
5 honest Setup needed (Baidu Qianfan, Lambda, Lepton, GLHF→Synthetic
duplicate, Kluster) with dated Wave 6 recheck reasons — not counted as
capacity. AI21 verified in Wave 6 ($10 credit/3 months, limited-time).

Performance (mock upstream, labelled; docs/perf-evidence.json):
startup 141 ms to /healthz; RSS 69.9 MB before soak, 304.3 MB after;
5,000 requests at concurrency 50, 0 errors, ~400 req/s,
p50 114 ms / p95 205 ms / p99 373 ms (Node v24.22.1, linux x64).

## Automated (already green on build machine)

- [x] `npm test` — **183/183** (52 core + 32 Wave 3 + 45 Wave 4 +
      28 Wave 5 + 26 Wave 6), mock upstream labelled
- [x] First-run wizard: welcome → connect → discover → Add model →
      test chat → JAEL AI token; skippable; state persisted across
      restart; reopenable from Settings
- [x] Catalog 92 presets, 87 verified; connect flow, discovery
      watchers, capacity ledger L1–L8, quota, bandit/hedging/degraded/
      cancellation/fusion, classification fail-closed, $0 ceiling,
      attribution, circuit/sticky/idempotency, MCP, client
      detect/repair/rollback, Quality Lab scoring, agent budgets,
      security headers/rate-limit/redaction scan
- [x] SIGKILL recovery, backup v2 restore rehearsal, token
      revoke/rotate, 2,000-req soak (Wave 3) + 5,000-req perf soak
- [x] Gate packs A–M (docs/GATES-A-M.md): PASS mock-labelled,
      real-key/JAEL AI/signing legs BLOCKED
- [x] NSIS script + electron-builder config validated (JSON);
      Windows build steps in docs/WINDOWS-INSTALLER.md

## Owner vet (your PC, your keys entered in the app — never hardcoded)

- [ ] Install portable zip per INSTALL.md; Hub opens at
      the live root endpoint shown in Settings (no /v1) and the first-run wizard appears
- [ ] Wizard: connect Groq (Get free key → paste → Connect & test),
      discover, Add model, test chat answers with attribution,
      JAEL AI token step understood; Skip + reopen from Settings works
- [ ] Providers & Keys: connect Google/Cerebras/OpenRouter the same
      way; wrong key → honest failure + hint; rotate/remove works
- [ ] Models & Catalog: Add model → model in JAEL AI dropdown;
      capacity ledger shows real free pools with reset clocks
- [ ] JAEL AI page: token from data\jael-ai-token.txt, public chat →
      real answer, truthful provider/model attribution
- [ ] Confidential chat with no local model → blocked fail-closed
- [ ] Paid model at $0 ceiling → blocked, never silent paid
- [ ] Agents & Integrations: detected clients truthful; repair
      dry-run, apply (backup), rollback restores config
- [ ] Language selector switches chrome (10 languages)
- [ ] Encrypted backup created; restore rehearsed into clean folder
- [ ] Live Traffic trace shows attempts timeline for a real request

## Blocked / owner inputs (honest)

- [ ] Real provider keys (entered by owner in app) — unlocks P1/P2
      live proof and real capacity accumulation
- [ ] Claude's JAEL AI side of the 10 integration gates (P5)
- [ ] NSIS installer .exe — needs Windows build machine
      (docs/WINDOWS-INSTALLER.md exact steps)
- [ ] Authenticode signing — needs owner certificate; unsigned
      builds show SmartScreen warning, expected
- [ ] GitHub push — not authorised yet (local commits only)
