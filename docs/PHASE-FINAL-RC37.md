# Phase Final — NIKA AI HUB 1.0.0-rc.37 (2026-12-22)

Build-to-end release on the preserved Base44 UI. The preserved Base44 files
were not edited; the only Base44-side file changed is the live wiring seam,
`public/base44/gateway-api-live.js`, which feeds real backend data into the
preserved UI. Amendments 1–33 are applied as specified, including:
10 languages (English, Russian, Yoruba, Arabic, French, Spanish, Portuguese,
German, Hindi, Chinese), System theme as the default, per-client
classification decided by the user (no confidential/local-only default
blocking external clients), and user-choice client connection — no forced
auto-apply/auto-configure, global or per-client. Detection is read-only;
a client is Detected, never Connected, until the user chooses to apply it,
and originals remain restorable per agent.

## What was wired / fixed in rc.37

- **Secondary seed uses real ids.** The Base44 live seed for secondary
  surfaces now carries real backend ids (providers, models, proposals,
  clients) instead of placeholder/sample identifiers, so actions taken on
  those surfaces act on the real records.
- **Intercepts.** Live-layer intercepts route preserved-UI actions to the
  real backend endpoints and surface real results/errors instead of the
  demo behaviour.
- **Silent-paid fail-closed.** Routing never silently crosses into paid
  usage: unknown-price or paid models are not eligible under the $0 default
  ceiling, and a named paid model maps to an eligible free-first route or
  fails closed — never a silent charge, never a bare `no_eligible_model`
  dead end when an eligible free model exists.
- **Ledger / quota / health.** Capacity-ledger and quota figures come from
  real recorded usage; model health shows inference-green only from real
  successful inference evidence (green = live, yellow = unstable,
  red = dead), not from a catalog listing alone.
- **Discovery dismissed / pseudo handling.** Dismissed discovery proposals
  stay dismissed, and pseudo/placeholder catalog entries are not presented
  as addable real models.
- **Reset scopes.** Reset is scoped (e.g. configuration-only reset keeps
  provider connections and keys); a full reset is a separate, explicit
  choice. Scoped reset does not destroy connections the user did not ask
  to remove.
- **Classification full-payload.** Per-client classification is applied to
  the full request payload, not just headers/metadata, so a client's
  chosen classification actually governs what may leave the machine.
- **Quality cancel / all.** Quality-lab runs can be cancelled, and
  run-all covers the full eligible set rather than a partial subset.
- **Failover multi-key.** Failover walks candidates across providers and
  across multiple keys for the same provider, so one exhausted/failed key
  does not stop routing while another key or model can answer.
- **Metrics gated.** `/metrics` requires admin authentication (401
  unauthenticated, 403 for inference-only tokens).
- **Settings allowlist.** Settings writes accept only known allowlisted
  keys; unknown or internal keys are rejected (400 `unknown_setting`)
  and nothing is saved on a rejected write.

## Honest remaining gaps

- **Preserved Sample labels remain.** Because the Base44 UI is preserved
  exactly, some surfaces still carry their original "Sample" labels even
  where live data now sits behind them.
- **Some preserved sample surfaces are not yet live**, including: usage
  day-bars (formula-derived, not measured daily usage), reliability
  figures (99.2 / 4s sample values), and security/about claims carried
  from the preserved UI copy. Treat those specific surfaces as sample
  until wired; do not quote them as measured.
- **Unsigned.** The installer and app exe are not Authenticode-signed;
  Windows may show an unknown-publisher prompt. Publisher metadata reads
  OTSI Ltd / NIKA AI Hub, but that is not a signature.
- **Update feed unset.** No signed update feed is configured
  (`update_manifest_url` empty); update checks report the feed as not set.
- **Ledger billions not proven.** The capacity ledger is wired to real
  recorded usage, but "billions of tokens" of accumulated free capacity
  has not been proven with real provider accounts at that scale. No such
  claim is made for rc.37.

## Awore's one vet (on his PC, after install)

1. Real key Add: connect one real provider with his own key pasted once
   in the Hub, Add a model from the same page, confirm it answers.
2. Clients toggle: confirm clients show Detected (not Connected), toggle
   one on by choice, confirm originals restore in one click.
3. Claude manual gateway: point Claude Desktop at the Hub gateway
   manually and confirm a reply through an eligible free model.
4. Playground: send a chat (including naming a paid model) and confirm
   it answers via free-first routing under the $0 ceiling.
5. Appearance / language: switch theme (System default) and language
   among the 10, confirm both persist.
6. Uninstall / publisher: confirm Installed apps shows Publisher
   OTSI Ltd / NIKA AI Hub and uninstall removes the app cleanly.

Until that vet passes on his machine, rc.37 is built and tested, not
proven in his hands.
