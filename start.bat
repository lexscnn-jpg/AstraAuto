@echo off
chcp 65001 >nul 2>&1
title AstraAuto AI Studio - Launcher
color 0A

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║     AstraAuto AI Studio  -  Launcher     ║
echo  ╚══════════════════════════════════════════╝
echo.

:: ── Check Docker ──
where docker >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Docker not found. Please install Docker Desktop first.
    echo  https://docs.docker.com/get-docker/
    pause
    exit /b 1
)

:: ── Check Node.js ──
where node >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Node.js not found. Please install Node.js first.
    echo  https://nodejs.org/
    pause
    exit /b 1
)

:: ── Check .env ──
if not exist ".env" (
    if exist ".env.example" (
        echo  [INIT] .env not found, copying from .env.example ...
        copy .env.example .env >nul
        echo  [INIT] .env created. Edit it to add your API keys.
        echo.
    ) else (
        color 0C
        echo  [ERROR] .env and .env.example both missing.
        pause
        exit /b 1
    )
)

:: ── Check node_modules ──
if not exist "node_modules" (
    echo  [INIT] node_modules not found, running npm install ...
    echo         This may take a few minutes on first run.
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

:: ── Start Docker infrastructure ──
echo  [1/3] Starting Docker services (MySQL, Redis, MinIO) ...

docker compose up mysql redis minio -d 2>nul
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Docker Compose failed. Is Docker Desktop running?
    pause
    exit /b 1
)

echo  [OK]  Docker services started.
echo        MySQL :13306  Redis :16379  MinIO :19000
echo.

:: ── Wait for MySQL to be ready ──
echo  [2/3] Waiting for MySQL to accept connections ...
set RETRIES=0
:wait_mysql
if %RETRIES% geq 30 (
    color 0E
    echo  [WARN] MySQL did not respond after 30s. Continuing anyway ...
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

:: ── Prisma db push (safe to run every time) ──
:db_push
echo  [2/3] Syncing database schema (prisma db push) ...
call npx prisma db push --skip-generate 2>nul
if %errorlevel% neq 0 (
    color 0E
    echo  [WARN] prisma db push returned an error. Check DB connection.
    echo         Continuing startup ...
    echo.
)
echo  [OK]  Database schema is up to date.
echo.

:: ── Start dev server ──
echo  [3/3] Starting dev server ...
echo.
echo  ════════════════════════════════════════════
echo   Open in browser:  http://localhost:3000
echo  ════════════════════════════════════════════
echo.

call npm run dev
