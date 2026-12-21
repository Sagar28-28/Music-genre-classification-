@echo off
setlocal
title SONIC AI — Startup Launcher

echo ==================================================
echo   SONIC AI - Music Genre Classification Platform
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Install Node.js 20+ from https://nodejs.org/ and retry.
  pause
  exit /b 1
)

where python >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Python is not installed or not in PATH.
  echo Install Python 3.10+ from https://www.python.org/ and retry.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/4] Installing frontend dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
) else (
  echo [1/4] Frontend dependencies already installed.
)

if not exist "venv\Scripts\activate.bat" (
  echo [2/4] Creating Python virtual environment...
  python -m venv venv
  if errorlevel 1 (
    echo [ERROR] Failed to create Python virtual environment.
    pause
    exit /b 1
  )
)

echo [3/4] Installing Python backend dependencies...
call venv\Scripts\activate.bat
pip install -q -r backend\requirements.txt
if errorlevel 1 (
  echo [WARNING] One or more Python packages failed to install. Check backend\requirements.txt.
)

if not exist "models\music_genre_cnn.keras" (
  echo [NOTE] No trained CNN found at models\music_genre_cnn.keras.
  echo        SONIC AI will start cleanly in disconnected ML mode until the model file is added.
)

echo [4/4] Starting FastAPI backend (port 8000) and Web Workspace (port 3000)...
start "SONIC AI FastAPI Backend" cmd /k "call venv\Scripts\activate.bat && uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

set FASTAPI_URL=http://127.0.0.1:8000
start "SONIC AI Frontend & API" cmd /k "set FASTAPI_URL=http://127.0.0.1:8000 && npm run dev"

echo.
echo SONIC AI is starting:
echo   Web Workspace : http://localhost:3000
echo   FastAPI Docs  : http://127.0.0.1:8000/docs
echo.
pause
