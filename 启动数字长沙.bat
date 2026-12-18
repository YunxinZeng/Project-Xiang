@echo off
setlocal
cd /d "%~dp0"
title Project Xiang
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 24+ is required.
 pause
 exit /b 1
)
if not exist "dist\index.html" (
 if not exist "node_modules\.bin\vite.cmd" call npm ci
 if errorlevel 1 goto error
 call npm run build
 if errorlevel 1 goto error
)
node tools\serve.mjs --open
if not errorlevel 1 exit /b 0
:error
echo Project Xiang failed to start.
pause
exit /b 1

