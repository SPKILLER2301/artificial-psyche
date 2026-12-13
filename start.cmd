@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24.12 or newer. See docs/setup.md
  pause
  exit /b 1
)
node --env-file-if-exists=.env src/doctor.ts
if errorlevel 1 (
  pause
  exit /b 1
)
node --env-file-if-exists=.env src/main.ts
if errorlevel 1 pause
