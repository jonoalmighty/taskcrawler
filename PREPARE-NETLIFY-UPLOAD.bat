@echo off
rem ============================================================
rem  Run this before every Netlify upload.
rem  It refreshes quest-log\update.json so installed Android apps
rem  notice the new version and download it (live updates).
rem ============================================================
set "PATH=C:\Program Files\nodejs;%PATH%"
node "%~dp0quest-log-android\make-update.js"
if errorlevel 1 (
  echo.
  echo Something went wrong - see the message above.
  pause
  exit /b 1
)
echo.
echo Ready! Now drag the quest-log folder onto Netlify (Deploys tab).
start "" explorer "%~dp0"
pause