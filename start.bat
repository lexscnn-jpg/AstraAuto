@echo off
title AstraAuto - Launcher
color 0A
cd /d "%~dp0"

echo.
echo  ==========================================
echo       AstraAuto  -  Production Launcher
echo  ==========================================
echo.

where docker >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Docker not found. Install Docker Desktop first.
    goto :done
)

where node >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Node.js not found. Install Node.js 18.18 or later.
    goto :done
)

if exist "%~dp0.env" goto :env_ok
if exist "%~dp0.env.example" goto :env_copy
color 0C
echo  [ERROR] .env and .env.example both missing.
goto :done

:env_copy
echo  [INIT] Copying .env.example to .env ...
copy "%~dp0.env.example" "%~dp0.env" >nul
color 0E
echo.
echo  !! Edit .env to set your secrets before continuing.
echo.
pause

:env_ok
echo  [OK] .env found

if exist "%~dp0node_modules" goto :deps_ok
echo  [INIT] Installing dependencies ...
call npm install
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] npm install failed.
    goto :done
)
:deps_ok

set USE_MINIO=0
findstr /C:"STORAGE_TYPE=minio" "%~dp0.env" >nul 2>&1
if %errorlevel% equ 0 set USE_MINIO=1

if "%USE_MINIO%"=="1" goto :start_with_minio
echo  [INFO] Storage mode: Local filesystem
echo  [1/4] Starting Docker (MySQL, Redis) ...
docker compose up mysql redis -d
goto :after_docker

:start_with_minio
echo  [INFO] Storage mode: MinIO
echo  [1/4] Starting Docker (MySQL, Redis, MinIO) ...
docker compose up mysql redis minio -d

:after_docker
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Docker Compose failed. Is Docker Desktop running?
    goto :done
)
echo  [OK] Docker services started.
echo.

echo  [2/4] Waiting for MySQL ...
set RETRIES=0
:wait_mysql
if %RETRIES% geq 30 (
    echo  [WARN] MySQL not ready after 30s, continuing ...
    goto :db_push
)
docker exec astraauto-mysql mysqladmin ping -h 127.0.0.1 -u root -pastraauto123 --silent >nul 2>&1
if %errorlevel% equ 0 goto :mysql_ok
set /a RETRIES+=1
timeout /t 1 /nobreak >nul
goto :wait_mysql
:mysql_ok
echo  [OK] MySQL is ready.
echo.

:db_push
echo  [3/4] Syncing database schema ...
call npx prisma db push --skip-generate >nul 2>&1
echo  [OK] Database schema synced.
echo.

echo  [4/4] Starting AstraAuto ...
echo.
echo  ==========================================
echo   AstraAuto:    http://localhost:61888
echo   Bull Board:   http://localhost:61889
echo   Press Ctrl+C to stop all services
echo  ==========================================
echo.
call npm run dev

:done
echo.
pause