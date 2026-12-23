@echo off
title NIKA AI HUB
cd /d "%~dp0"
set PORT=8317
if exist "runtime\node.exe" (
  set "NODE=runtime\node.exe"
) else (
  where node >nul 2>nul || (echo Node.js 24 or newer is required. Install it free from https://nodejs.org then run this again. & pause & exit /b 1)
  for /f "tokens=1 delims=." %%v in ('node --version') do set NODEMAJOR=%%v
  set NODEMAJOR=%NODEMAJOR:v=%
  if %NODEMAJOR% LSS 24 (echo Your Node.js is version %NODEMAJOR% - NIKA AI HUB needs version 24 or newer. Update free at https://nodejs.org then run this again. & pause & exit /b 1)
  set "NODE=node"
)
echo NIKA AI HUB starting - console at http://127.0.0.1:8317
echo Keep this window open while you use the Hub. Press Ctrl+C to stop.
start "" http://127.0.0.1:8317
"%NODE%" src\server.js
echo.
echo NIKA AI HUB stopped. If there is an error above, copy it and send it for support.
pause
