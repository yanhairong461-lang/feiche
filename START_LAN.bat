@echo off
cd /d "%~dp0web"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or newer first.
 pause
 exit /b 1
)
echo LAN mode: trusted private Wi-Fi only. Do not expose to the Internet.
echo Other devices use this computer's LAN IPv4 address and port 8000.
ipconfig
set LAN=1
node server.mjs
pause
