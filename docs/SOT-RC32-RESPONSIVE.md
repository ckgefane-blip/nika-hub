# NIKA AI HUB — SOT (2026-12-21)

Awore's **NIKA-AI-HUB-RC32-Responsive-Final.exe** is the source of truth henceforth.
It supersedes all prior rc installers in the central portal (NIKA Hub folder).

- Bytes: 159726512
- SHA-256: 9095e06ec9ca5f48dc9d997d1aef5866388c61f0b28d2fbdc062af5280332c83
- Portal: https://drive.google.com/file/d/16NfjnW6-f69bNjM-f352k1DrDBIwn-38/view?usp=drivesdk
- Owner live-test report: `NIKA-Live-Test-Report.md` (16 destinations + Modalities,
  widths 1600/1366/1200/1024/900/768, no overflow/API errors on final pass;
  fresh profile only — no real credentials/inference/JAEL handshake verified).

Delta vs rc.32 repo build, verified by extraction: **only `public/index.html`**
changed — responsive presentation CSS (container queries, shell/grid/table
wrapping) plus `auto:free-first`/`auto:best`/`auto:private` added to the
initials-fallback (NO_LOGO) list. That exact file is now committed in this repo,
so repo and SOT installer UI match.
