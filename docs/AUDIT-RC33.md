# RC33 — Stability, Integration & User Experience

Fixes Codex audit N01–N59 (waves 1–6) plus Muse P0/P1 audit:
classification defaults for external clients, end-to-end tool calling
(Chat/Responses/Messages), admin console auth/CSRF/scopes, discovered
pricing + paid-ceiling enforcement (no silent paid), model/key failover,
straight key → models roll out on Providers & Keys → Add same page,
Agents Add/Edit/Repair/manual forms and truthful detection counts,
dead/fake controls, responsive entire App, glowing green/yellow/red
health text, KPI click-through, Publisher OTSI Ltd with proper NSIS
Installed-apps registration + uninstaller (marker-guarded).

Verification: full test suite (waves to 48), disposable end-to-end
scenarios (409 pause, profile collision, approval confirm, 5-model
connect 1 added/4 pending, failed key replacement preserves working
key, repair/rollback, schedule picker, staged restore, Security KPIs),
real-DOM click retest across all 17 views (dangerous actions blocked,
marked separately), screenshot proof. Live Windows/client proof remains
the owner's install test; unsigned installer (SmartScreen: More info →
Run anyway).
