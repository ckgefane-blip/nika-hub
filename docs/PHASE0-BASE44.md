# Phase 0 — Base44 UI preserved, live backend seam (2026-12-22)

Awore alone-route: Muse builds NIKA AI HUB; Claude Code + Codex on JAEL AI.
Blueprint: updated 254pp + amendments 1-33 (uncompressed), 10 languages
(en ru yo ar fr es pt de hi zh), System theme default, classification
per-client user-decided.

## Preserved exactly
- All Base44 parts in `public/base44/` byte-identical to supplied zip;
  `REFERENCE-nika-ai-hub.html` sha256 matches Awore's file.
- Only designated replaceable layers change: `gateway-api-live.js`
  (real fetch seam, same contract) + live DB state injected by
  `src/base44.js` over sample seed. Old UI retained at `/legacy`.

## Backend law fixed
- Auto-configure clients OFF by default; requires explicit owner opt-in
  (`auto_configure_opt_in`); launch/periodic/model-added never write
  client configs without it. Apply selected = user-ticked only.
- Classification: per-client `classification_default` user-settable
  (`POST /api/agents/:id/profile`); external default internal, explicit
  confidential/restricted stays local-only fail-closed.
- Draw order free -> limited-time paid -> paid within ceiling (existing
  routing), any agent/model name mapped to eligible model (rc.35).

## Verified Phase 0
- Disposable boot: `/` serves Base44 UI (502,768 bytes), healthz ok.
- wave53: 25 PASS. Screenshot: ui-proof/base44-phase0-overview.png.

## Remaining (next phases, numbered)
1. Page-by-page live wiring audit (every control vs backend).
2. Straight Add popup -> key -> models same page against real providers.
3. Clients page per-agent toggle/checkbox/Select all proof.
4. Routing queue/failover live proof, ledger truthfulness.
5. Installer rc.36 (Publisher OTSI Ltd, uninstall, 10-lang installer),
   screenshot proof, Awore vet once. No push without Awore yes.
