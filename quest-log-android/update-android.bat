@echo off
rem Copies the latest TaskCrawler web files (from ..\quest-log) into the Android app.
rem Run this after you change anything in quest-log, then press Run in Android Studio.
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
call npx cap copy android
echo.
echo Done! Now press the green Run button in Android Studio.
pause
