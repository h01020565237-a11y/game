@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto python
start "" http://localhost:8787/
node v29\pvp\server.mjs
pause
exit /b
:python
where py >nul 2>nul
if errorlevel 1 goto missing
echo AI mode only
start "" http://127.0.0.1:8787/pvp-qa.html
py -3 -m http.server 8787 --bind 127.0.0.1
pause
exit /b
:missing
echo Install Node.js 22 or later from https://nodejs.org/ and launch again.
pause
