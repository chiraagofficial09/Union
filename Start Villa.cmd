@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  start "" "index.html"
  exit /b
)
node.exe serve.cjs --open
if errorlevel 1 pause
