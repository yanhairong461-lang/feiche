@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  start "Turbo Island Server" cmd /k node server.mjs
  goto open_game
)
where py >nul 2>nul
if %errorlevel%==0 (
  echo Python mode: offline racing only, install Node.js for multiplayer.
  start "Turbo Island Server" cmd /k py -m http.server 8000 --bind 127.0.0.1 --directory dist
  goto open_game
)
where python >nul 2>nul
if %errorlevel%==0 (
  echo Python mode: offline racing only, install Node.js for multiplayer.
  start "Turbo Island Server" cmd /k python -m http.server 8000 --bind 127.0.0.1 --directory dist
  goto open_game
)
echo Please install Node.js or Python, then run this file again.
pause
exit /b 1
:open_game
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8000/
