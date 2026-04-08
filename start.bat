@echo off
chcp 65001 >nul 2>&1
title AstraAuto - Launcher
color 0A

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║      AstraAuto  -  Production Launcher   ║
echo  ╚══════════════════════════════════════════╝
echo.

:: ── Check Docker ──
where docker >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Docker not found. Please install Docker Desktop first.
    echo          https://docs.docker.com/get-docker/
    pause
    exit /b 1
)

:: ── Check Node.js ──
where node >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Node.js not found. Please install Node.js ^>=18.18.
    echo          https://nodejs.org/
    pause
    exit /b 1
)

:: ── Check .env ──
if not exist ".env" (
    if exist ".env.example" (
        echo  [INIT] .env not found, copying from .env.example ...
        copy .env.example .env >nul
        color 0E
        echo.
        echo  !! IMPORTANT: Edit .env to set your own secrets before continuing.
        echo     Required:  NEXTAUTH_SECRET, API_ENCRYPTION_KEY
        echo     Optional:  LLM API keys (set in the web UI after first login)
        echo.
        pause
    ) else (
        color 0C
        echo  [ERROR] .env and .env.example both missing.
        pause
        exit /b 1
    )
)

:: ── Check node_modules ──
if not exist "node_modules" (
    echo  [INIT] Installing dependencies (first run, may take 2-3 min) ...
    echo.
    call npm install
    if %errorlevel% neq 0 (
        color 0C
        echo  [ERROR] npm install failed.
        pause
        exit /b 1
    )
    echo.
)

:: ── Detect storage mode ──
findstr /C:"STORAGE_TYPE=minio" .env >nul 2>&1
if %errorlevel% equ 0 (
    set USE_MINIO=1
    echo  [INFO] Storage mode: MinIO (S3-compatible)
) else (
    set USE_MINIO=0
    echo  [INFO] Storage mode: Local filesystem
)

:: ── Start Docker infrastructure ──
echo.
if %USE_MINIO% equ 1 (
    echo  [1/4] Starting Docker services (MySQL, Redis, MinIO) ...
    docker compose up mysql redis minio -d 2>nul
) else (
    echo  [1/4] Starting Docker services (MySQL, Redis) ...
    docker compose up mysql redis -d 2>nul
)
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Docker Compose failed. Is Docker Desktop running?
    pause
    exit /b 1
)
echo  [OK]  Docker services started.
echo.

:: ── Wait for MySQL ──
echo  [2/4] Waiting for MySQL ...
set RETRIES=0
:wait_mysql
if %RETRIES% geq 30 (
    color 0E
    echo  [WARN] MySQL did not respond after 30s. Continuing ...
    goto :db_push
)
docker exec astraauto-mysql mysqladmin ping -h 127.0.0.1 -u root -pastraauto123 --silent >nul 2>&1
if %errorlevel% neq 0 (
    set /a RETRIES+=1
    timeout /t 1 /nobreak >nul
    goto :wait_mysql
)
echo  [OK]  MySQL is ready.
echo.

:: ── Prisma db push ──
:db_push
echo  [3/4] Syncing database schema ...
call npx prisma db push --skip-generate >nul 2>&1
if %errorlevel% neq 0 (
    color 0E
    echo  [WARN] prisma db push failed. Check DATABASE_URL in .env
    echo.
)
echo  [OK]  Database schema synced.
echo.

:: ── Start application ──
echo  [4/4] Starting AstraAuto ...
echo.
echo  ╔══════════════════════════════════════════════╗
echo  ║                                              ║
echo  ║   AstraAuto:       http://localhost:3000      ║
echo  ║   Bull Board:      http://localhost:3010      ║
echo  ║                                              ║
echo  ║   Press Ctrl+C to stop all services          ║
echo  ║                                              ║
echo  ╚══════════════════════════════════════════════╝
echo.

call npm run dev
