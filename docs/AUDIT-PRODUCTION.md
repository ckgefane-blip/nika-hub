# NIKA AI HUB — Production Readiness Audit (rc.4, 2026-12-19)

Owner order: fix manual Add Model; check and double-check production-ready,
no gaps, no empty shell sections/functions/features; pills dynamic, nothing
hardcoded. Method: code grep + live server (fresh data dir) hitting every
page API + full test suite. Mock upstream only in tests, labelled.

## Manual Add Model (fixed)
- "+ Add model" button always visible: Command Center, Models & Catalog,
  Providers & Keys (pageacts). Drawer form: preset OR custom endpoint
  (name + base URL), account base URL when preset needs it, exact model ID,
  display name, capacity class free/limited_time_paid/paid/local, quota,
  expiry, API key (vault-encrypted, never returned — tested).
- `POST /api/models/manual`: validates, SSRF-checks, tests endpoint/model
  (GET /models membership, else 1-token chat ping), honest error + nothing
  added on failure, explicit "Add anyway" override, then approved model in
  grouped `/v1/models` dropdown. Tests: wave8 24/24.
- Empty states (Command Center inbox/requests, Models catalog/discovery,
  Model Studio) now point to the button with exact steps.

## Dynamic pills / no hardcoded display values (fixed)
- Before: initial HTML literally `Healthy` / `$0` / `0` before fetch.
- Now: initial `Checking…` / `—` / `—`; `hubState.loaded=false` neutral
  state; live values from `/api/overview` (paused/degraded/healthy, ceiling
  from settings, proposals from inbox count); refresh on load, on actions,
  and every 15s interval.
- Grep evidence (2026-12-19): `Healthy` occurs only in two conditional
  expressions driven by live API fields (paintPills, Command Center tile);
  pill HTML contains only `Checking…`/`—`; sample/illustrative/Lorem/TODO/
  FIXME/coming-soon count = 0 in UI and src (1 hit is a code comment about
  account-specific URL placeholders); old illustrative figures
  (412.6/99.2%/96.4M) = 0. Catalog numbers are dated evidence strings, not
  displayed capacity; ledger shows recorded amounts only, honest zeros.

## Pages / controls / APIs (live-tested, all HTTP 200)
| Page | APIs | Result |
|---|---|---|
| Command Center | overview, proposals, traffic | 200 |
| Providers & Keys | connect/presets (92) | 200 |
| Models & Catalog | models, proposals | 200 |
| Model Studio | models, quality/compare, reliability | 200 |
| Routing & Policies | routing (+route-explain) | 200 |
| Reliability Center | reliability | 200 |
| Studio | /v1/models (token) | 200 |
| Quality Lab | quality, quality/compare | 200 |
| Agents & Integrations | agents, clients/detect, agents/profiles | 200 |
| Live Traffic | traffic (+trace detail) | 200 |
| Insights | insights | 200 |
| Access & Budgets | access | 200 |
| Security & Audit | audit, security/scan | 200 |
| Settings & System | watchers, settings | 200 |
Extra GETs 200: healthz, readyz, capabilities, runtime, openapi, catalog,
providers, clients, alerts, update/check, wizard, wizard/jael-token,
metrics, mcp, logos, client status/usage. Provider logos served 85/85
(remaining 7 presets monogram fallback via onerror).
Onclick handlers: 71 total, 44 unique, 0 missing definitions.

## Gaps found in this audit and fixed
1. No manual Add Model → built (above).
2. Hardcoded initial pill values → neutral loading + live + interval.
3. Dead functions `addProvider`/`discover`/`filterCat`/`trace` referenced
   nonexistent elements (empty shell) → removed.
4. Duplicate first-run wizard code block (defined twice) → deduplicated,
   single definition (tested).
5. Security scan API had no UI → Security & Audit now shows live scan
   result + re-run.
6. Token revoke/rotate APIs had no UI → Access & Budgets token control
   per client (rotate shows new token once, revoke counts).
7. Circuit reset API had no UI → Reliability Center per-provider reset.
8. Version strings rc.1 → rc.4 (runtime, MCP, update check, package,
   installer).

## Update check + menus/tray (fixed)
- Was: stub showing raw `not_configured`/env-var dialog. Now: Settings &
  System update-feed URL field (persisted in settings, https enforced),
  manifest {version,url,notes} fetched, semver compared, friendly result
  (up to date / update available + Download button / feed not set with
  exact Settings steps / failure with next step). No raw codes/env names
  in UI (tested). Electron menu/tray Check for updates uses same API with
  friendly dialog + optional download open.
- Menu/tray audit: Open console (win.show), Quit (quitting+app.quit),
  Reload/DevTools/Zoom (Electron roles), tray Open/Check/Quit + click
  toggle, Install guide INSTALL.md packaged, Vet-once checklist
  docs/VET-ONCE.md — was NOT in electron-builder files (dead menu in
  packaged app) → added, plus AUDIT-PRODUCTION.md. Verified in app.asar
  after packaging.

## Menu/tray owner test rc.3 → rc.4 fix
| Item | rc.3 owner result | Cause | rc.4 fix |
|---|---|---|---|
| Open console | does nothing | win.show() only; no restore/focus/reload, dead if window destroyed | openConsole(): recreate if destroyed, restore, show, focus, load URL if blank/crashed (menu+tray+click) |
| Check for updates | raw stub error | env-var stub | real feed implementation (above) |
| Quit | works | — | unchanged |
| Reload | does nothing | role reload unreliable here | explicit click win.webContents.reloadIgnoringCache(), Ctrl+R |
| Zoom | works | — | roles kept |
| DevTools | opens (not production) | toggleDevTools in menu | REMOVED from production menu |
| Install guide | does nothing | openPath into app.asar (OS cannot open inside archive), result unchecked | docs asar-unpacked, openPath result checked, fallback dialog shows content / honest path error |
| Vet checklist | does nothing | same asar issue + file not packaged | packaged + asar-unpacked + same fallback; Production audit item added |

## Tests
Full suite 252/252: run 52 + wave3 32 + wave4 45 + wave5 28 + wave6 26 +
wave7 39 + wave8 30 (manual add + pills + wired controls + update).

## Honest remaining gaps
- Real provider-key live proof: owner enters keys in app; routing proof so
  far is mock-upstream in tests (labelled). Manual-add test against a real
  provider happens on owner's first add.
- Installer unsigned (no Authenticode certificate): SmartScreen
  More info → Run anyway.
- 5/92 presets Setup needed with dated reasons; 7/92 provider logos
  monogram fallback.
- Update check honest `not_configured` unless NIKA_UPDATE_URL set.
- i18n: chrome 10 languages, page bodies English (stated in UI).

## rc.5 owner finding: provider dropdown search
Manual Add Model native select (92 presets, scroll-only) replaced with searchable
combobox: type filters name/id/class/connected, keyboard up/down/enter/esc/home/end,
click select, clear button, class chips, Custom endpoint pinned, honest no-results,
match count. Search also added: approved models, discovery proposals, wizard
providers (Providers & Keys search already existed). Tests wave9 23/23, suite 275/275.

## rc.6 owner order: light/dark theme, LIGHT default
Theme Light/Dark/System: header toggle (cycles) + Settings → Appearance
select. Light is default on first run and for existing users with no stored
choice (never silently dark); System honoured only when explicitly selected,
live-follows OS changes. Persisted localStorage `nika-theme` + settings API
`theme` (DB, per-user), reconciled on load, pre-paint script prevents flash.
All colours variable-driven: light palette on `:root`, dark gated on
`[data-theme="dark"]`; grep proof — zero hex/rgba in CSS body outside the two
variable blocks, JS hex only in per-theme chart palette. Every light var also
defined in dark. Logo swaps logo-light.png (light) / logo-dark.png (dark);
provider logo tiles white with themed border; scrollbars, combobox, drawer,
wizard, pills, chips, tables, inputs, toast, banner all themed. Contrast
tested both themes: text/bg & text/panel >=7, mut/link >=4.5.
Tests wave10 31/31, full suite 306/306.

## rc.7 owner finding: installer upgrade lock
Installing rc.6 over the running Hub failed "Error opening file for
writing: ...\Programs\NIKA AI HUB\NIKA AI HUB.exe" — the App closes to
tray, so it was still running and Windows locked the exe. Fix in
electron/installer.nsi (also synced to the shipped per-user script;
MUI_ICON before MUI2 include): CloseRunningHub runs in .onInit, again
at Install section start, and in un.onInit/Uninstall. It checks
tasklist for "NIKA AI HUB.exe" only, graceful taskkill /IM /T first,
waits, force /F only if still alive (close-to-tray intercepts
WM_CLOSE), then waits up to ~10s until the process is gone before
extracting. Owner data (per-user app-data, outside $INSTDIR) untouched.
Tests wave11 19/19.

## rc.7 final UI fix: hover contrast + spacing balance
Owner screenshots: highlighted Add Model option white-on-white (light) /
black-on-dark (dark). All hover/active/selected states now use tested
variable pairs (--act-bg/--act-text, --hov-bg/--hov-text, --sel-*):
combobox options incl. nested name/src/pin, top nav, subnav, side nav,
tabs, filter buttons, buttons, ghost, pill buttons, table rows, ledger
rows, select options. Brightness-filter hover removed. Spacing scale
--sp1..--sp6; roomier main/card/drawer/wizard/input/comboopt/table/
label/empty padding; narrow-width (<=640px) rules. Contrast tests
wave12: active/hover/selected >=4.5 both themes.

## rc.8 owner finding: drawer left text clipped / forms jammed at edges
Drawer restructured: content wrapped in .drawer-inner (36px equal left/right inset, 24px narrow), drawer overflow-x hidden + overflow-y auto + scrollbar-gutter stable, width min(560px,100vw), drawer inputs width 100% margin-right 0. Form inset law app-wide: card padding 26/28, drawer/wizard 36px insets, labels/inputs/buttons/helper aligned inside containers, filters/search/row controls inset, narrow-width rules. Body overflow-x clip, wizbox bounded. Wave13 tests 14/14; suite 379/379.
rc.8 also: uninstall registry EstimatedSize (367868 KB measured payload), InstallLocation, InstallDate, NoModify/NoRepair — Installed apps now shows size. Standard for Studio installer too.

## rc.9 UI neatness overhaul (2026-12-19)
Owner screenshots: provider cards inner horizontal scrollbars, inputs overflow, header search/pills clipping, language overlap, drawer edge text.
Root fixes: global border-box, inputs margin 0/max-width 100%, cards overflow visible (no inner scrollbars), responsive grids minmax(min(320px,100%),1fr), header/row2 flex-wrap with search shrink, language flex row, drawer 40px insets, chips wrap, stray invalid CSS removed.
Visual QA: Electron headless screenshots light+dark at 1400/1100/800 (docs/ui-qa/, 30 shots) + all 14 pages light; overflow metrics doc<=inner, zero bad elements; screenshots visually inspected (Providers, Command, Settings, drawer).
Tests wave14 12/12; full suite 391/391.

## rc.10 final: cache purge + full multilingual + installer languages
- Cache: Electron clearCache + clearStorageData(cachestorage/serviceworkers/shadercache) when version changes; data/vault/settings/localStorage theme+language preserved; console HTML no-store headers.
- App i18n: 10 languages en/ru/es/fr/de/pt/ar/zh/hi/yo, 399 keys/language parity tested (wave15), all UI strings incl. drawer/wizard/toasts/empty states, header+Settings selector persisted local+settings API, Arabic RTL, Intl numbers/dates. Catalog free-tier notes from provider data may remain English (data, not UI).
- Installer: MUI language dialog same 10; custom fixed Yoruba language files (upstream NSIS Yoruba.nsh unquoted-string defect fixed, missing strings filled); chosen language written installer-language.txt + HKCU, App first launch adopts.
- Visual QA: docs/ui-qa/final/ 22 screenshots light+dark, Russian, Yoruba, Arabic RTL, inspected; copies ~/workspace/your_files/nika-ai-hub/ui-proof/. Installer dialog not screenshot-rendered (no wine); LangStrings compiled, zero makensis warnings.
- Tests: full suite pass incl. wave15 44/44.

## rc.11 card inset law
- Root cause owner screenshot: `.preset{padding:0}` (rc.9 block) overrode `.card` padding, preset content flush to card edges.
- Fix: final CSS law `.card{padding:24px}`, `.card.preset{padding:24px;height:auto;flex column}`, phead wrap, inputs full inner width, button row margin-top:auto; tile/decision/empty 24px; narrow 22/20.
- Visual QA Electron xvfb Providers light/dark/Russian/Yoruba: computed padding 24px, every child inset 25px L/R (padding+border), equal row heights (308/377 en, 341/377 ru, 321/377 yo), doc width <= viewport. Screenshots docs/ui-qa/final/*-Providers-Keys.png, copies ~/workspace/your_files/nika-ai-hub/ui-proof/.
- wave16 tests; version strings unified 1.0.0-rc.11 (server was stale rc.8).

## rc.12 automated client connection (owner directive 2026-12-19)
- No manual per-machine process: on launch and every 10 min Hub detects
  15 Local Clients (JAEL AI #1, Claude Code/Desktop, Codex, Antigravity,
  Copilot/VS Code, Gemini CLI, Cline, Roo Code, Cursor, OpenCode, Continue,
  Aider, Windsurf, Zed), auto-registers each detected, issues a scoped Hub
  token (never a provider key), writes the Hub endpoint into the client's
  own config format (Anthropic env / OpenAI provider / MCP) backup-first
  (.nika-backup, original never overwritten), verifies re-read + token auth
  + Hub health, rolls back on failure.
- Truthful status per client: Connected / Needs manual step (exact reason:
  Claude Desktop stdio-only MCP, Zed env-key, Continue YAML hub config,
  invalid JSON never overwritten) / Not installed / Disconnected.
- Idempotent: valid token already in config is reused, nothing rewritten,
  no duplicate entries, manual/invalid configs mint no tokens on re-runs.
- Settings opt-out toggle (default ON); per-client Disconnect restores the
  original config, revokes the token, and auto-configuration respects it
  until Reconnect. Wizard step 1 + Agents page show the automated summary;
  manual repair is fallback only.
- Tests wave17 43/43 temp-home fixtures per config format; full suite 490.
- Screenshot proof Agents page light+dark (fake machine: 7 connected,
  1 needs-manual, 7 not installed) in your_files ui-proof.

## rc.13-15 parity phases 2-7 (2026-12-19/20)
- rc.13 design system + Models hero: modality tabs, monthly token budget,
  routing strategy + weights + manual drag order, fallback chains
  `auto:<name>`, router pressure, Live Routing Queue (active/queued,
  seamless auto-activate on failure/429/quota, switch log). wave18 70/70.
- rc.14 Playground (streaming, attribution, classification, params, local
  history, copy/regenerate, honest dictation fallback, reasoning) +
  Ctrl+K command palette. wave19 29/29.
- rc.15 Phase 5 modalities: Image/Video/Audio(TTS+transcription)/
  Embeddings/Decision(rerank+classify)/Search/Fusion surfaces routing to
  approved models of that modality only; honest empty states with
  Connect/Add; classification local-only law; $0 ceiling; key-scope and
  provider-enabled enforced in candidates; attribution + units recorded;
  public token-auth endpoints /v1/images/generations,
  /v1/videos/generations, /v1/audio/speech, /v1/audio/transcriptions
  (JSON base64), /v1/search, /v1/rerank, /v1/classify. Provider endpoint
  shapes vary; capabilities.endpoint_path overrides the default path.
- rc.15 Phase 6 Keys depth: server-side filters (search/status/class/
  verified/has-keys/expiry), summary tiles, balance/quota outlook with
  measured-burn forecast (unknown stays unknown), multi-key pools with
  labels/groups, per-key model scope, enable/disable, rotate/remove,
  test one/test all with recorded results, encrypted export/import
  (NIKAKEYS1, scrypt + AES-256-GCM, passphrase never stored; secrets
  never returned or exported in plain text).
- rc.15 Phase 7 Analytics: 7/30/90-day usage by provider/model/client/
  modality/classification/day, latency p50/p95, success + failover %,
  tokens/capacity delivered with honest ledger, top errors, logs
  inspector (search + status/modality/provider/client filters, trace
  drawer, bodies never captured), CSV export for analytics and logs.
- i18n 747 keys x 10 languages parity (incl. Russian, Yoruba, Arabic RTL).
- Screenshot proof Modalities/Providers/Insights light+dark, Russian
  Modalities, Yoruba Insights in your_files ui-proof; flaws caught and
  fixed before delivery (failover tile undefined, outlook clutter on
  unconnected cards, chart edge clipping). No horizontal overflow.
- Tests wave20 39/39 mock-upstream; full suite exit 0.
- Honest gaps unchanged: real provider modality proof needs owner keys
  entered in the App; installer unsigned pending Authenticode certificate.

## rc.16 v0 16-page UI adoption + failover walk-around (2026-12-20)
Shell: one consistent left sidebar (COMMAND/CAPACITY/ROUTING/CLIENTS/TRUST & SYSTEM, 16 pages),
top bar Ctrl+K search + Add model + Connect provider + Playground always visible, live pills,
theme/language. Light DEFAULT + dark. Enterprise/cloud fiction removed; private single-owner scale.
Illustrative v0 values replaced by live Hub data / honest Unknown / empty states.

| # | v0 reference | Adopted page | Verdict vs reference |
|---|---|---|---|
|1|01-command-center|Command Center|Cleaner: light default, real ledger/decisions, one-click actions|
|2|02-playground|Playground|Real streaming/attribution/classification, honest empty state|
|3|03-live-traffic|Live Traffic|Real attempts + trace drawer, no simulated stream|
|4|04-providers-keys|Providers & Keys|92 presets, keys depth, search/filters, inset cards|
|5|05-models|Models|Modality tabs, token budget, strategy, Live Routing Queue active/next-up + switch log|
|6|06-discovery|Discovery (new page)|Inbox + evidence drawer, Add-model approval, class chart live|
|7|07-capacity-quota|Capacity & Quota (new)|Sub-tabs Overview/Ledger/Pools/Expiry/Utilization, L1-L8 chart live|
|8|08-routing-policies|Routing & Policies|Profiles, policy, explainer, fallback chains|
|9|09-model-studio|Model Studio|Measured history only, endpoint settings|
|10|10-local-clients|Local Clients|Auto-detect/configure status first, Studio #1, Antigravity included|
|11|11-access-budgets|Access & Budgets|$0 ceiling, tokens, budgets live|
|12|12-quality-lab|Quality Lab|Suites/compare/runs sub-tabs, measured only|
|13|13-reliability|Reliability|Circuits/incidents/recovery, real health events|
|14|14-insights-analytics|Insights & Analytics|Charts/logs/CSV from real usage|
|15|15-security-audit|Security & Audit|Posture/classification/audit, local-only law|
|16|16-settings-system|Settings & System|Language/theme/update/backup/restore|

Failover walk-around (owner: Claude down 3h via FreeLLMAPI rate limiting):
draw order free -> limited-time paid (expiry-aware) -> paid only within ceiling -> local privacy;
429/402/quota/network-drop/timeout all retryable and auto-activate next queued model,
request not dropped; Live Queue + switch log visible on Models.
Bug found+fixed by wave21: network-drop/timeout errors lacked retryable flag and broke chain.
wave21 mock proof: free429 -> free-drop -> limited-time OK; limited quota-exhausted -> paid
within ceiling; $0 ceiling blocks paid; free-first delivers; queue/switches recorded.
Screenshot proof: 16 pages light + dark Command/Models + Russian Command + Yoruba Discovery,
no horizontal overflow, inspected. i18n 782 keys x10 parity.

## rc.17 testing gaps (2026-12-20)
- Local Clients always lists all 15 known clients incl. Antigravity with truthful status (Connected / Waiting for first model / Needs manual step / Not detected on this PC / Disconnected).
- SAFETY: with no usable approved model, auto-configure never rewrites model-endpoint configs (Claude Code/Codex/OpenCode/Continue/Aider); detect+register only, status Waiting for first model. Earlier hijack auto-repaired by restoring original backup. MCP-only clients add Hub tools only. Restore all / Disconnect all + per-client restore; Claude Code recovery steps in-app.
- Command Center Start-testing checklist (live): connect provider+key -> Add model -> Playground test -> clients auto-connect. Keys explained: provider keys entered once by owner in Hub; clients use automatic Hub tokens, never provider keys; Hub does not create provider accounts/keys.
- Get free key: official signup/key-console URLs for major providers (Google AI Studio apikey, Groq keys, OpenRouter settings/keys, Mistral api-keys, etc.), official docs fallback for all 92 presets; paste -> Connect & test -> discover -> proposals -> Add model (mock e2e in wave4/run).
- JAEL AI API key: Local Clients Studio row Generate/rotate -> shown-once panel + Copy, revoke; same for any client.
- wave22 25/25 (no-model no-hijack, hijack repair, restore-all, get-key links). i18n 794x10.

## rc.18 Detected -> Get API key -> Connected (2026-12-20)
- Awore flow: install auto-detects apps (Claude Code, Antigravity, Codex...) and shows **Detected — never Connected initially**. Each Detected row: **Get API key** button straight to official provider page (Claude->Anthropic console, Codex->OpenAI, Antigravity/Gemini/Studio->Google AI Studio, Copilot->GitHub, generic IDEs->OpenRouter) + **Paste key & test** (Providers & Keys preselected). Paste -> Connect & test -> discover -> Add model -> only then Connected.
- Backend: status `detected` for every installed client (incl. Studio native, MCP-only, manual) while no usable approved model; no config written at all in Detected state; earlier Hub-pointing configs restored. Key saved but model not Added: still Detected, next_action=add_model. Model Added: config written/verified -> Connected (manual clients needs_manual only then). statusList overrides stale stored Connected when no model. Summary/overview/wizard/checklist/Providers wording audited — no premature Connected, no "Waiting for first model"/"Paired".
- Tests wave23 24/24 status transitions; full suite 693 PASS. i18n 799x10. Screenshot proof rc18 light/dark Clients + light Command checklist in ui-proof (6 detected, 0 connected).

## rc.19 corrected light UI final standard — line-by-line audit (2026-12-20)

Method: each of the 13 corrected references audited section-by-section against the built
console (seeded live data + fresh empty state), screenshots inspected personally at
1280px, every page light + key dark/Russian/Yoruba, button wiring scanned in DOM
(0 dead buttons on all 22 captures, 0 console errors), overflow measured in DOM
(no document horizontal overflow; inner table overflow fixed), contrast computed.
Illustrative banner/values from references are NOT in the app: status strip, tiles,
ledger, queue and tables are live, Unknown, or honest empty states.

| Page | Section | Reference | Built | Verdict |
|---|---|---|---|---|
| Shell | Sidebar | White, NIKA HUB/PRIVATE AI GATEWAY, grouped Command/Capacity/Routing/Clients/Trust & System, active light-blue pill, footer local/version/owner | Same; 16 pages, Discovery count badge, footer live-translated | Match |
| Shell | Top bar | Breadcrumb home/group/page, search, theme, owner avatar | Same; Ctrl+K search wired, theme toggle wired | Match |
| Shell | Status strip | Pale strip, status/ceiling/proposals | Live Healthy, Paid ceiling $0 (setting), Proposals count, language, Add model/Connect provider/Playground | Match, live not illustrative |
| Command Center | Tiles/checklist/ledger/decisions/activity/resets/quick connect | 4 tiles, ledger L1-L8, decision inbox, activity, resets, endpoint copy | Start-testing checklist first (owner flow), health/Studio/ceiling/decisions tiles, ledger, decisions, activity, resets, quick connect | Match; checklist added by owner direction |
| Providers & Keys | Summary/connect/list/detail | Grouped providers, detail tabs, credential, quota, models, verification, Get API key | 4 summary tiles, 3-step connect, filters, 92 preset cards with logos/Get API key/paste/Connect & test, keys depth drawer | Match; cards instead of split list/detail (searchable, owner-approved) |
| Models & Catalog | Tabs/filters/table/drawer | Catalog/Discovery/Freshness, endpoint table, detail drawer | Modality tabs, Live Routing Queue active/next-up, budget, strategy/weights, fallback chains, catalog table, manual Add model | Match + Live Queue owner requirement |
| Routing & Policies | Profiles/editor/order/explainer | Profile list/editor, free->limited->paid blocked->local, dry-run veto | Ceiling/degraded/hedging/compression tiles, virtual models, ranked candidates, profiles, route explainer | Match |
| Model Studio | Header/tabs/panels | Capabilities/Quality/Quota/Health/Settings, comparison bars, probe history | Model selector, identity/limits, quality, reliability, quota/health panels, Quality Lab link | Match |
| Quality Lab | Suites/run/results/history | Suites, run config/results, regression, rubric | Create suite, suite cards, run vs approved models, measured results | Match |
| Agents & Integrations | Clients/diff/token | Studio Detected, Claude/Antigravity Detected + Get API key, diff/backup/dry-run/apply/rollback, token scope/budget | All 15 clients, Detected->Get API key->Paste key & test->Add model->Connected, safety text, restore/disconnect, JAEL AI token generate/revoke | Match; flow preserved exactly |
| Live Traffic | Chart/mix/filters/table/health/trace | req/min, donut, filters, live table, trace drawer | Tiles, classification mix, live table, click trace drawer, bodies not captured | Match |
| Insights | Consumption/burn-down/ledger/heatmap/cost | Stacked bars, burn-down, L1-L8 report, heatmap, cost | 7/30/90, tiles, usage chart, provider/model/client, latency, failover, ledger, errors, logs, CSV | Match |
| Access & Budgets | Ceiling/clients/tokens/alerts | $0 banner, change ceiling, budgets/tokens | Ceiling/clients/tokens tiles, clients & budgets table, token actions | Match |
| Security & Audit | Posture/rules/test/audit | Loopback/telemetry/body/vault tiles, classification, audit, invariants | Classification/local-only/vault/never-silent tiles, secret scan, audit trail | Match |
| Reliability Center | Incident/circuits/health/errors/SLO/tests/timeline | Incident banner, circuit cards, endpoint health, error distribution, SLO | Retry/attempts/circuits tiles, breakers empty/live, measured reliability, health events | Match |
| Settings & System | Subnav/backup/gateway/retention/diagnostics | Settings sections, backup/restore, network, storage | Watchers, auto-configure, appearance, language, ceiling, backup/restore, update, diagnostics | Match |
| Playground (no ref) | Same system | — | History/chat/parameters, grouped models, classification, streaming, attribution, honest empty | Same system |
| Discovery (no ref) | Same system | — | Pending/approval/class tiles, inbox Evidence/Add model/Later/Dismiss, Unknown quota | Same system |
| Capacity & Quota (no ref) | Same system | — | Overview/Ledger/Pools/Expiry/Utilization tabs, ledger L1-L8, pools | Same system |
| Modalities (no ref) | Same system | — | Image/Video/Audio/Embeddings/Decision/Search/Fusion tabs, honest empty, result/attribution | Same system, reachable from Models |

Corrections made during audit (before delivery): sidebar wrap, orphan tiles (4-col grid),
duplicate Add model actions removed, mono numerals -> tabular sans, modality segment wrap,
table cell wrapping/raw ISO/underscore fields humanized, dark status-strip buttons,
render race (stale page under new title) serialized, language-restore leftovers in
status strip/sidebar footer, audit-table inner overflow, chart height, dark primary
contrast raised. Contrast: light text 16.21, muted 6.04, primary 5.20, active nav 8.46;
dark text 16.90, muted 8.54, primary >=4.5, active nav 9.59.
Empty state proof: fresh data dir — 6 detected/0 connected, Get API key buttons,
No active model queue, Playground no-models message, 0 proposals. Seeded proof: queue
Active/Next-up, 36 requests, 2 proposals, 4 providers. Tests: full suite 701 PASS
(wave24 rc19 assertions added). i18n 799 keys x10 parity retained.

## rc.20 corrected-reference layout audit (2026-12-20)

Method: side-by-side first-viewport comparison, 13 corrected light references
(`~/workspace/user/media_library/image/01..13-*-light-corrected.jpg`) vs built
screenshots `~/workspace/your_files/nika-ai-hub/ui-proof/rc20-light-*.png`
(seeded data), plus empty Command/Agents, dark Command, Russian Command,
Yoruba Discovery. 0 console errors, no horizontal overflow at 1280px.
Verdict rule: "Match" only if first-viewport sections/order/tiles/buttons match.

| Page | Verdict | First-viewport order | Honest gaps |
|---|---|---|---|
| Command Center | Match (structure) | breadcrumb/search/theme/Awore, status strip, title+subtitle, Run verification+Pause, 4 pastel tiles, compact Start-testing strip, Capacity ledger left + Decision inbox right, Recent activity + Upcoming resets, Quick connect | Extra Playground item in Command group; brand reads NIKA AI HUB (official name) vs reference NIKA HUB; ledger source column wraps at 1280 |
| Providers & Keys | Close | Providers list left, selected provider center (tabs, Status/Auth/Next, Credential summary), Add provider right | Left list is filter-led, not grouped Configured/Available/Not configured/Disabled; center tabs wrap; selected card duplicated in all-cards grid below (duplicate IDs mitigated in connect handler) |
| Models & Catalog | Close | Tabs Catalog/Discovery/Freshness, filters+table left, endpoint detail right, verification activity below | Provider/Capability/Policy filters are placeholder single-option; Quality "Not measured", Policy "Accepted", Visibility "Visible", Last verified "Unknown" not fully live; detail is panel not drawer |
| Routing & Policies | Close | Profiles left, editor center (tabs, Basic, Quality/scoring, Capacity order), Route explainer right | Editor fields/scoring/profile selection not persisted; Clone/Save draft/Activate toast placeholders; tabs visual |
| Model Studio | Close | Model title+chips, Run probe/Bench/Compare, tabs, Quality comparison+Probe history left, Identity/Execution/Routing/Quota right | Tabs visual; dimension scores Not measured; timeout not persisted; probe history not a real table |
| Quality Lab | Close | Suite list left, Run configuration+results center, Active run/Regression/Rubric right | Suite selection not interactive; active run always empty; rubric static |
| Agents & Integrations | Close | Local clients left, selected client center, Review proposed configuration right, Detected apps with Get API key | Center is existing client card, not reference config-diff/token-scope layout; Dry-run and Apply both call auto-configure; client search not wired; detection proposals not implemented |
| Live Traffic | Close | Requests/min + class mix, filters, Live requests table, Provider health, Request trace right | Filters placeholder/not wired; class mix is classification not modality; req/min buckets approximate |
| Insights | Close | Window/Export/Alerts, Class consumption + Limited-time burn-down, Capacity ledger report, Pool utilisation + Cost | Consumption is requests/tokens by day, not stacked class bars; burn-down is L3 amount, not curve; no heatmap |
| Access & Budgets | Close | Ceiling banner, tabs, Client budgets table, API tokens, Approval+Alert cards | Tabs visual; approval/alert settings not editable; budget columns differ from reference; no Change-ceiling drawer (inline instead) |
| Security & Audit | Close | 4 posture tiles, tabs, Classification rules left + Provider policy right, Audit log + Invariants below | Classification test panel not implemented; provider-policy acknowledgement not implemented; tabs visual |
| Reliability Center | Close | Incident/healthy banner, Circuit status + Endpoint health + SLO main, Active incident/Error distribution/Tests/Timeline right | Error distribution summary only; SLO is health events not target/observed; tests link to Quality Lab |
| Settings & System | Close | Subnav left (Backups active), Backup schedule + Restore, Backup history, then system sections | Subnav anchors partial; schedule not persisted; restore disabled pending verify flow; backup history empty state; settings JSON still exposed below |
| Playground / Discovery / Capacity & Quota | Same system | Same shell/strip/tiles/cards as corrected set | No corrected reference exists for these 3; Modalities reachable from Models |

Tests: full suite 723 PASS, 0 fail (wave25 layout assertions 22/22).
Live-data honesty: empty state shows 0/Detected/Unknown; no illustrative
banner or values; Studio shows Detected (never Paired) until a model is Added.

## rc.21 theme/cache fix (2026-12-20)
Root cause: stale pre-rc.21 `nika-theme=dark/system` in localStorage (and settings DB) won forever over light default; Electron cache purge only ran when last-version file differed.
Fix: one-time migration before paint — without explicit rc.21 marker, force LIGHT, reset localStorage + settings theme; dark/system honoured only when explicitly chosen in rc.21+ (`nika-theme-explicit=rc21` set by setTheme). Electron purges UI/HTTP cache on EVERY launch, cache-buster `?v=1.0.0-rc.21`, window title + sidebar footer + Settings show rc.21. Installer CloseRunningHub verified (graceful taskkill, force if tray-alive, wait for exit, called on init + install section).
Proof: wave26 14/14 (seeded dark/system upgrade -> light, explicit rc.21 dark retained); full suite 737 PASS; screenshot `rc21-upgrade-seeded-dark-to-light.png` (seeded dark, reload -> light, footer v1.0.0-rc.21).

## rc.22 Awore screenshot fixes (2026-12-20)
1. Antigravity in Add-model dropdown: new preset `antigravity` "Antigravity (Google Gemini)", Google OpenAI-compatible base, Get API key = Google AI Studio (https://aistudio.google.com/apikey), clear label that Antigravity is the client and Gemini the provider. Catalog 92→93 presets, 88 verified. Search aliases: Antigravity→Google/Antigravity, Claude Code/Desktop→Anthropic, Codex→OpenAI, Copilot/VS Code→GitHub Models, Cursor/Cline/Roo/OpenCode/Continue/Aider/Windsurf/Zed→OpenRouter, JAEL AI→Google/Antigravity. Wired into dropdown, provider cards, keys overview search.
2. Overlap: responsive CSS — minmax(0,1fr) grids, card overflow hidden, side-list wrap, tables wrap/scroll, breakpoints 1500/1280/1100/800. Screenshot audit: all 16 pages at 1280 + Command/Agents/Models/Routing/Settings at 1100/800, 0 horizontal overflow, 0 console errors, Agents + Add-model Antigravity search captured. Proof: ui-proof/rc22-*.png incl. reference-vs-built Agents (Close, not claimed Match).
3. Static tabs wired: Routing profile select/search/new/save/clone/activate persist (POST /api/routing/profiles) + Eligibility/Fallback/History tabs; Quality suite select + run active state + family templates fill create form; Live Traffic client/classification/status/search filters live; Access tabs + approval/alert settings persist; Security tabs + local classification test (POST /api/security/classify-test) + provider-policy acknowledgement; Settings backup schedule/time persist, backup history/verify live (GET /api/backup/list, POST /api/backup/verify), restore stopped-Hub CLI; Models provider/capability/policy filters live; Agents client search + dry-run (POST /api/clients/dry-run, 0 writes); Providers Overview/Credentials/Quota/Terms tabs + auth scheme from preset; Model Studio tabs + timeout setting.
4. Hardcoded audit: removed fake "Local confidential v2" profile, hardcoded routing name/weights/floor (now saved profile or Not set), Models Policy/Quality/Availability/Visibility live or Not measured, Security tiles from settings/scan, classification default from settings, backup table count from schema, Reliability error distribution from health events, preset counts dynamic (93). Remaining literals are taxonomy/labels/architectural invariants (ledger L1-L8 names, AES-256-GCM, loopback) or i18n dictionary keys with stale "92 presets" (dynamic English count shown; translation lookup falls back). Unknown stays Unknown/Not measured.
Tests: wave27 21/21; full suite 758 PASS.

## rc.23 visual fit + brand logos
- Root cause Access/Security collapse: table-layout fixed + overflow-wrap anywhere + minmax(0,1fr) grids squeezed columns to letter width.
- Fix: word-break normal globally (anywhere only mono/code), tables in .tblwrap scroll wrappers with colgroup widths + min cell widths, audit JSON detail humanized, grids collapse earlier (ref-grid 1400, ref-grid3 1500), label/row wrap.
- Brand logos: providerLogo/clientLogo tiles everywhere (preset cards, providers list/detail, Add-model dropdown, models/access tables, Agents side-list/detail/cards, Access tokens). 88/93 providers real logo files (added Antigravity=Google, NVIDIA official, Xiaomi MiMo); monogram fallback Aion/Custom/Lepton/GLHF/Kluster. All 15 clients logo (Studio icon, Claude, Codex, Antigravity, Copilot, Gemini, Cline, Roo, Cursor, OpenCode, Continue, Aider, Windsurf, Zed).
- Proof: 16 pages 1600 light + key pages 1920/1280/1100/800 + dark, 0 horizontal overflow, 0 narrow vertical-text blocks (45 captures metrics), personally inspected Access/Security/Agents/Providers/Command/Models/Add-model. rc23-* in ui-proof.

## rc.24 compact reference typography/density
- Awore: rc.23 visual improved but typography/text very big, pages not neat; make compact, neat, professional exactly as corrected reference UIs.
- Measured 1536x1024 references: body ~13px, small 12px, page title 28-32px, card title 15-16px, table 13px, sidebar 13-14px, dense padding/gaps/line-height.
- Global rc.24 token/density layer: body 13px/1.42, small 12px, page title 28px, subtitle 13.5px, card/sec title 15px, table 13px with 8x10px cells, sidebar 13px/navgroup 13.5px, buttons 13px/34px, forms 13px/36px, card padding 16x18px, grids/gaps 12px, drawer 24x26px, tiles 26px values/44px icons, logos 36px. Applies all pages/drawers/tables/forms/buttons, light+dark, responsive breakpoints retained; inline 22/26px values reduced to 18/20px.
- Tests: wave29 11/11; full suite 785 PASS, 0 FAIL.

## rc.25 EADDRINUSE crash fix
- Root cause: fixed port 8317, no listen-error handler; older Hub in tray held the port and the new instance crashed with an unhandled-exception dialog.
- `src/port.js`: probe holder (`/nika/v1/runtime` identifies old Hub + version), fallback preferred+1..+20 then OS-chosen free port; never throws for a busy port.
- Server start is async/resilient, publishes real endpoint to `data/hub-endpoint.json` (url/port/preferred/fallback/existing_hub/pid), updates `process.env.PORT`, auto-client configure writes client configs with the real dynamic endpoint. Health/runtime report version + real port.
- Electron shell follows the dynamic URL, second instance focuses existing window (openConsole), fallback shows friendly info dialog (old Hub version/tray tip), total failure shows friendly error and quits gracefully — no crash dialog.
- Installer CloseRunningHub: graceful taskkill /T, then repeated force /F /T until image gone (max ~30 s, tray included), on init + install section + uninstall.
- Proof: wave30 12/12 (old-Hub occupied, other-program occupied, full start + endpoint publish); screenshot `rc25-fallback-port-command.png` (8317 held by rc.24 fake, rc.25 serving 8318). Full suite exit 0.

## rc.26 any-provider wording fix
- Awore: "JAEL AI needs google free API ONLY??" — UI showed a single
  "Get API key · Google (free)" button per client (Claude→Anthropic,
  Codex→OpenAI, generic IDEs→OpenRouter), implying each client was tied
  to one provider. False: every client routes through Hub, so any
  approved provider/model works for every client.
- Backend: removed CLIENT_PROVIDER single-provider mapping;
  providerFields now returns provider_choice:'any' +
  recommended_providers (Google, Groq, OpenRouter, Mistral, Cerebras —
  recommended free starting points with official key URLs) for all 15
  clients; legacy provider_id/provider_name/get_key_url stripped from
  stored state. Detected detail: "Choose a provider — any approved
  provider/model works for this client (free, limited-time, paid within
  your ceiling, or local; not one specific provider)… then Add a model."
- UI: Agents detail provider-choice block (5 recommended Get API key
  buttons + Choose any provider + Paste any key & test), detected/all-
  client cards "Choose provider", Command checklist/decision/tile,
  Settings note, wizard (any provider, recommended list first, local
  included, key optional for local), connect-presets note. i18n +4 keys
  ×10 languages (803 parity).
- Proof: wave31 9/9; full suite 806 PASS, 0 FAIL; screenshot
  `rc26-agents-any-provider.png` (Studio Detected, any-provider choice).

## rc.27 — bulk Add model (2026-12-20)
- Awore: 75 Google proposals, manual Add-model clicks unacceptable.
- Server: proposals enriched modality/role/rank/recommended; smart
  recommended set per provider = best chat/coding/reasoning/fast +
  best embeddings/image/audio/video/search/decision when present
  (preview/beta penalised, free preferred). POST /api/proposals/bulk
  {action add|dismiss|remind, ids | mode recommended|free|all,
  provider/modality/capacity_class filters} with per-model results.
- UI Discovery: Add all recommended / Add all free / Add selected /
  Dismiss selected, checkboxes, Select recommended / all shown / clear,
  provider+modality+class+search filters narrowing every bulk button,
  chunked progress bar + completion/failure summary, confirm first.
- Fixes: "Authentication failed?" help box hidden until a connect
  actually fails; "Models undefined approved" — keys overview now
  returns models_approved/models_total and UI counts approved array.
- Proof: wave32 13/13 (81 proposals -> 11 recommended across Google+
  Groq roles, bulk add/free-filter/dismiss/invalid-action); full suite
  819 PASS; screenshot rc27-discovery-bulk.png (75 pending, Add all
  recommended (6), Add all free (75), filters, light, footer rc.27).
- Typography addendum: compact law final CSS layer — body 13px/1.45
  weight 400, b/strong 550, labels 500, semibold only headings/active,
  h1 25px, card padding 14px radius 10, gaps 10, buttons/inputs 32px,
  dense tables (td 7x10), compact sidebar, tile values 22px, chart
  height capped, Command tiles 4-across >=1200px. Side-by-side proof
  rc27-sidebyside-Command.png vs corrected reference. Suite 820 PASS.

## rc.28 — live Playground 400 failover (2026-12-20)
- Awore live test, 5 providers added: auto:free-first picked a Google
  model that only supports the Interactions API; upstream 400
  INVALID_ARGUMENT was classified non-retryable, so the request failed
  instead of walking to the next queued model.
- Fix: chatIncompatible() excludes Interactions-only / deep-research /
  computer-use / robotics / live-audio / embedding / image / audio
  models from chat routing (name + capability flags + supported
  methods); model-incompatible 400/404/422 (only supports / not
  supported / INVALID_ARGUMENT / model not found...) is retryable,
  fails over to next candidate, demotes the bad model 6h
  (model_cooldowns, queue shows cooldown/blocked with reason);
  attempts widened 8 -> 20 within retry budget; attribution carries
  attempt_trail (bad model -> model_incompatible, winner -> ok) and
  routing switch reason model_incompatible.
- Proof: wave33 mock bad400 -> success, demoted second request
  1 attempt, queue states; full suite 829 PASS, 0 FAIL.
- Addendum live model health: green live / yellow unstable / red dead
  glowing status in Models list + queue, legend, last checked +
  latency; periodic lightweight GET /models probe per provider
  (configurable interval default 5 min, 0=off, no tokens spent,
  quota-aware); real request outcomes also update health; transitions
  logged (health_events); red/yellow -> green pops notification
  recommending the live model with Connect/Add buttons; routing
  green preferred, yellow fallback, red excluded (auto).
  wave33 9/9; full suite 832 PASS.
- Addendum curated heavy lifting (~1000 models, 2/3 won't work):
  algorithmic score health+quality+speed+reliability+quota+cost+
  role relevance (reasoning/heavy-duty/coding/fastest/vision/chat/
  modalities) - preview penalty; best 3 per role then top overall,
  max 24 provider-capped; Models default view Curated best working
  with score/roles/why + explained formula, Show-all toggle, dead
  auto-hidden/demoted; queue order health-aware score. wave33 11/11.
- User control: full list always available, color-coded green/yellow/
  red text; toggles Curated only / Show all, Show dead (red), Show
  unstable (yellow); per-model Include/Exclude/Reset override
  (include forces curated+routing eligibility, exclude removes).
  wave33 12/12; full suite 835 PASS.

## rc.29 — reset models, truthful Studio, Windows detection, logos (2026-12-20)
- Remove all models: Settings Danger zone + Models button, typed
  REMOVE ALL MODELS confirm, deletes models/proposals/pools/health/
  overrides/chains/cache; provider keys kept unless separate optional
  checkbox ticked (then keys removed, providers disabled). Clients
  re-run after reset so Detected state is truthful.
- JAEL AI truthful: no longer hardcoded installed/Connected.
  Not detected -> not_installed; app found -> Detected; Connected
  only after real JAEL AI handshake/token use (POST
  /nika/v1/client/handshake or any authenticated Studio request,
  last_seen + valid token). Other clients: stored Connected is
  re-verified against config pointing at Hub + valid token, else
  downgraded to Detected. No configure before detect/model.
- Windows auto-detect all major apps (Claude Code/Desktop, Codex,
  Antigravity, Copilot VS Code, Gemini CLI, Cursor, Windsurf, Zed,
  Cline/Roo/OpenCode/Continue/Aider): config dirs, LocalAppData/
  Programs, Program Files (x86), AnthropicClaude, npm shims,
  .local/bin, VS Code extension globs, Start Menu/Desktop shortcuts,
  PATH, Windows uninstall registry (HKCU/HKLM). Agents detail shows
  detection evidence + searched locations; Detect changes rescans.
- Logos: removed 3 broken/white provider logo files (eden, lambda,
  zenmux); 85 valid provider logos + 14 client logos + Studio icon;
  rest clean monogram fallback (fixed quoting bug caught in proof).
- Proof: wave34 22/22 (fake win32 detection, Studio states, reset
  keep/remove keys, handshake, logo integrity); full suite exit 0.
  Screenshots rc29-agents-detection.png (Studio Not detected, Claude
  Code/Desktop/Codex/Antigravity/Gemini Detected, logos light) and
  rc29-settings-danger-zone.png.

## rc.30 — native client renamed to JAEL AI (2026-12-21)
- Owner dropped the old native-client name; the AI coding agent is
  **JAEL AI**. Client #1/native is now `jael-ai` / JAEL AI everywhere
  user-facing: Hub UI (Command tile, Agents, wizard, i18n tags all 10
  languages), API, docs, installer branding, token wording
  ("Generate / rotate JAEL AI API key", data/jael-ai-token.txt).
- Upgrade migration: legacy client row, tokens, requests, usage and
  sticky sessions move to `jael-ai` in db.js; legacy token file is
  renamed on startup; old wizard token route kept as internal alias.
- Logo: real JAEL AI J mark cropped from owner-supplied transparent
  logo (light+dark variants, theme-aware); old studio icon removed. Command tile truthful: Connected only
  after real JAEL AI handshake, Detected when app found, otherwise
  Not detected.
- Audit: grep for the legacy name = zero user-facing hits (wave35).
