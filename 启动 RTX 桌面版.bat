@echo off
setlocal
cd /d "%~dp0"
title Project Xiang - RTX
where node.exe >nul 2>nul
if errorlevel 1 goto error
if not exist "artifacts\rtx\live\installed.json" (
 powershell.exe -NoProfile -File "tools\live\install.ps1"
 if errorlevel 1 goto error
)
node "tools\live\launch.mjs" --wide
if not errorlevel 1 exit /b 0
:error
echo See artifacts\rtx\live\desktop.log or docs\rtx\LIVE.md
pause
exit /b 1
