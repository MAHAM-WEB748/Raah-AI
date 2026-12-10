@echo off
title RaahAI - Instant Launcher
cd /d "%~dp0"

echo ===================================================
echo   RaahAI - Your AI-Powered Vision Companion
echo ===================================================
echo.

if not exist "frontend\dist\index.html" (
    echo Building frontend bundle...
    pushd frontend
    call npm run build
    popd
)

echo Starting RaahAI on http://127.0.0.1:8000 ...
echo Opening browser in 3 seconds...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://127.0.0.1:8000"

cd backend
".\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
