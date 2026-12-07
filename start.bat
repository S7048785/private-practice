@echo off
rem Thin launcher: all logic lives in scripts/launch.js (kept ASCII on purpose,
rem cmd reads .bat in the OEM code page and would garble non-ASCII text).
rem
rem   start.bat              run prebuilt artifacts (build only when missing)
rem   start.bat --build      force rebuild (frontend + backend)
rem   start.bat --port=9930  change port
setlocal
cd /d "%~dp0"
rem switch the console to UTF-8 so the Chinese output of launch.js renders
chcp 65001 >nul

where bun >nul 2>nul
if errorlevel 1 (
  echo [ERROR] bun not found in PATH. Install Bun 1.4+ from https://bun.sh
  pause
  exit /b 1
)

bun scripts\launch.js %*
if errorlevel 1 pause
