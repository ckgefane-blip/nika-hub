# NIKA AI HUB — Windows installer build (exact steps)

Honest status: the NSIS script (`electron/installer.nsi`) and the
electron-builder config (`electron/electron-builder.json`) are ready and
validated, but no installer .exe exists yet — building one needs a
Windows machine (or Wine + makensis), and code-signing needs the owner's
Authenticode certificate. Until then the portable zip is the deliverable
and Windows SmartScreen will warn on unsigned builds. That warning is
expected; it is not a sign of damage.

## What you need on the Windows build machine

1. Windows 10/11 64-bit.
2. Node.js 24 or newer (https://nodejs.org) — check: `node --version`.
3. NSIS 3.x (https://nsis.sourceforge.io/Download) — check in a new
   terminal: `makensis /VERSION`.
4. (Optional, for signing) Windows SDK signtool + the owner's
   Authenticode certificate (.pfx) and its password.

## Build steps (numbered, in order)

1. Copy the repository to the Windows machine and open a terminal in its
   root folder (the folder containing `package.json`).
2. Install the desktop build tools (one time; downloads Electron):
   `npm install --no-save electron electron-builder`
3. Produce the unpacked app:
   `npx electron-builder --win dir --x64 --config electron/electron-builder.json`
   - Success looks like a new folder `dist\win-unpacked\` containing
     `NIKA AI HUB.exe`.
   - If it fails on icon format, convert `electron\icon.png` to
     `electron\icon.ico` (256x256) with any icon tool and re-run.
4. Build the installer from the script:
   `makensis electron\installer.nsi`
   - Success looks like `release\NIKA-AI-HUB-Setup-1.0.0-rc.1.exe`.
   - Alternative one-step route (electron-builder's own NSIS target,
     using the same config): `npx electron-builder --win nsis --x64
     --config electron/electron-builder.json` — use ONE route, not both,
     so there is exactly one installer artifact to vet.
5. Record the artifact: in PowerShell,
   `Get-FileHash release\NIKA-AI-HUB-Setup-1.0.0-rc.1.exe -Algorithm SHA256`
   and note the size. These numbers go in the vet-once pack.
6. Test install on a clean Windows user account: run the installer,
   accept the directory, finish with "Start NIKA AI HUB now", confirm
   the console opens and the first-run wizard appears, connect a real
   provider key, Add model, test chat, then uninstall from
   Settings > Apps and confirm shortcuts/registry entries are gone.
   Owner data is intentionally left behind by uninstall.

## Signing (owner certificate required)

1. With the certificate file available, sign the installer:
   `signtool sign /f <certificate.pfx> /p <password> /tr http://timestamp.digicert.com /td sha256 /fd sha256 release\NIKA-AI-HUB-Setup-1.0.0-rc.1.exe`
2. Verify: `signtool verify /pa /v release\NIKA-AI-HUB-Setup-1.0.0-rc.1.exe`
3. Re-record the SHA-256 hash AFTER signing (signing changes the file).
4. Never commit the .pfx or its password to the repository.

## Minimum requirements (floor)

Windows 10/11 64-bit, 2 GB free RAM, 500 MB free disk for the Hub.
No particular PC or GPU is required; local models need their own
extra RAM/disk. The portable zip additionally needs Node.js 24+;
the Electron installer bundles its runtime and does not.
