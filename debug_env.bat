@echo off
cd /d "%~dp0"

set LOG=%~dp0debug_log.txt

echo === AstraAuto Debug Log === > "%LOG%"
echo Date: %date% %time% >> "%LOG%"
echo. >> "%LOG%"

echo [1] cd /d result >> "%LOG%"
echo     cd=%cd% >> "%LOG%"
echo     dp0=%~dp0 >> "%LOG%"
echo. >> "%LOG%"

echo [2] dir /b of current folder >> "%LOG%"
dir /b "%~dp0.env*" >> "%LOG%" 2>&1
echo. >> "%LOG%"

echo [3] dir /a (show attributes) >> "%LOG%"
dir /a "%~dp0.env" >> "%LOG%" 2>&1
echo. >> "%LOG%"

echo [4] if exist tests >> "%LOG%"
if exist "%~dp0.env" (echo     dp0 exist=YES >> "%LOG%") else (echo     dp0 exist=NO >> "%LOG%")
if exist ".env" (echo     rel exist=YES >> "%LOG%") else (echo     rel exist=NO >> "%LOG%")
if exist %~dp0.env (echo     dp0 noquote exist=YES >> "%LOG%") else (echo     dp0 noquote exist=NO >> "%LOG%")
echo. >> "%LOG%"

echo [5] type first line of .env >> "%LOG%"
set /p FIRSTLINE=<"%~dp0.env"
echo     first_line=%FIRSTLINE% >> "%LOG%"
echo. >> "%LOG%"

echo [6] codepage >> "%LOG%"
chcp >> "%LOG%" 2>&1
echo. >> "%LOG%"

echo [7] whoami >> "%LOG%"
whoami >> "%LOG%" 2>&1

echo Done. See debug_log.txt
echo.
echo Log written to: %LOG%
pause