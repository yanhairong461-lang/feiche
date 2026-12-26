@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "Set-Clipboard -Value (Get-Content -Raw -Encoding UTF8 -LiteralPath 'CODEX_TASK.txt')"
where codex >nul 2>nul
if not errorlevel 1 (
  start "Turbo Island Codex" cmd /k codex "Read AGENTS.md and CODEX_TASK.txt in this directory and carry out the task."
  exit /b
)
start "" "%CD%"
echo Task copied. Open this folder in the Codex desktop app and press Ctrl+V.
echo Select your preferred model in Codex. The script does not change your model.
pause
