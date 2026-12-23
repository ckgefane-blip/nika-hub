# Pre-package audit — rc.31 (2026-12-21)

Scope: verify agreed fixes before packaging. No exe packaged in this audit.
Method: full test suite, grep, live seeded server (5 providers, disposable
data), Electron screenshots at 1536×1024 personally inspected.

## Checklist

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | JAEL AI rename, zero user-facing NIKA Studio | PASS | grep `NIKA Studio\|nika-studio` over repo (excl .git): 0 hits. JAEL AI in UI/API/docs/i18n/installer; client #1/native |
| 2 | JAEL J logo light/dark | PASS | `public/jael-ai-logo-light.png` + `-dark.png` (512², owner-supplied mark); theme-aware tile |
| 3 | Pages 1–13 exact reference shell | PASS (Close-to-Match) | Page-by-page side-by-side proof each page, Awore moved on each time; honest diffs recorded per page (live values vs illustrative, extra nav items, Linux font rendering) |
| 4 | Profile top-right functional + upload image | PASS | Click menu, upload/change/remove avatar, name edit, persisted `/api/profile`; live API test upload+remove in this audit; wave36 |
| 5 | Algorithm in App backend, seamless | PASS (code/tests) | Draw free→limited→paid-ceiling→local; 429/402/quota/network/timeout + model-incompatible 400/404/422 walk to next; demote incompatible 6h; attempt trail; queue active/next auto-activate. Live proof on Awore's PC still pending (his 5 providers) |
| 6 | Health green/yellow/red + curated + override | PASS | Probes default 5 min configurable, no tokens; curated best working default, Show all, Include/Exclude/Reset; wave33 |
| 7 | Auto-detect Detected → Get API key any provider → paste → Add model → Connected | PASS (code/tests) | 15 clients, registry/AppData/Program Files/shortcuts/PATH/extensions, evidence; JAEL Connected only on real handshake; no config rewrite while Detected; any-provider wording. Real Windows detection proof = Awore's machine |
| 8 | Reset Remove all models | PASS | Live test this audit: typed confirm removed 5 models + 3 proposals, keys kept (5 providers remain), clients re-run |
| 9 | Cache clear + light default | PASS | Electron cache purge every launch, data/vault/settings preserved; light default, upgrade forces light once unless explicit choice |
| 10 | Logos providers/clients | PASS | 85 provider logo files, 14 client logo files + JAEL mark, monogram fallback; 93 presets / 88 verified, 5 Setup-needed honest |
| 11 | Compact typography | PASS | Body 12–13.5px dominant, normal weights, semibold headings/active only |
| 12 | Bulk Add model | PASS | Discovery Add all recommended/free/selected, filters, progress; screenshot this audit |
| 13 | Dynamic, no hardcoded/illustrative | PASS | Pills live (Healthy/$0 ceiling adjustable/Proposals count), ledger live/Unknown, no illustrative banner/618/484.6M in UI; stale "92 presets" strings fixed to 93 in this audit |
| 14 | Installer icon/EstimatedSize/auto-close/languages | PASS (script) | MUI_ICON/MUI_UNICON before MUI2 include, icon in App exe before NSIS, EstimatedSize registry value, graceful+force taskkill of Hub image, 10 languages incl. Russian/Yoruba, installer language adopted. EstimatedSize must be re-measured on the rc.31 payload at packaging |
| 15 | Playground/Discovery/Capacity/Modalities same system | PASS | Screenshots this audit: same shell/sidebar/status strip/profile, overflow 0, 0 console errors. Fixes: Modalities breadcrumb Capacity (was Command), Discovery by-class horizontal bars |

## Fixes made in this audit
1. Version bumped rc.30 → rc.31 everywhere (package/server/UI/Electron/NSIS/tests) — pages 1–13 changed since rc.30, footer must not claim rc.30.
2. Modalities breadcrumb/group = Capacity.
3. Discovery "Proposals by class" horizontal bars.
4. Stale "92 presets" i18n strings → 93.

## Gaps / not proven here (honest)
- Live multi-provider routing/failover on Awore's PC with his real keys: not yet proven; Playground auto:free-first retest pending install.
- Real Windows auto-detection (Claude Desktop etc.): proof is his machine.
- Capacity ledger values mostly Unknown until real quota data measured; no billions claim.
- Unsigned installer (SmartScreen More info → Run anyway); signing certificate is owner input.
- Update feed manifest URL unset; GitHub push not authorised (local commits only).
- Catalog 5 Setup-needed presets; some provider logos monogram fallback.
- Agents centre Close not Match (config-diff simplified vs reference).
- EstimatedSize in NSIS is rc.30-measured; re-measure rc.31 payload when packaging.
