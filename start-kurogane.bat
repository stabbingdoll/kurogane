@echo off
title Kurogane Kanji - Local Server (Live Gemini)
set "PATH=C:\Program Files\nodejs;C:\Program Files\Git\cmd;%PATH%"
cd /d "%~dp0"

echo ============================================================
echo   Kurogane Kanji - Starting Local Server (localhost:3000)
echo   Live Gemini active via local .env
echo   Close this window when you are done playing.
echo ============================================================
echo.

start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000/"
call npm.cmd run dev
pause
