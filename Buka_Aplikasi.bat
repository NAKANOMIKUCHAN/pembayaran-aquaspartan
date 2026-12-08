@echo off
title Aqua Spartan Swimming Club
echo ============================================================
echo   AQUA SPARTAN SWIMMING CLUB - SISTEM MANAJEMEN ^& SPP
echo ============================================================
echo   Memulai server lokal aman untuk Firebase Auth...
echo.

set "APP_URL=http://127.0.0.1:8080/"

where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [PERINGATAN] Node.js tidak ditemukan. Membuka versi web HTTPS...
    set "APP_URL=https://nakanomikuchan.github.io/pembayaran-aquaspartan/"
    goto :LAUNCH_BROWSER
)

:: Cek apakah port 8080 sudah aktif di localhost
netstat -ano | findstr /R /C:"127\.0\.0\.1:8080 .*LISTENING" >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    pushd "%~dp0"
    start /min "Aqua Spartan Local Server" cmd /c "node server.js --local"
    popd
    timeout /t 2 /nobreak >nul
)

:LAUNCH_BROWSER
:: Cek keberadaan Microsoft Edge
where msedge >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" msedge --app="%APP_URL%"
    exit /b 0
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%APP_URL%"
    exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app="%APP_URL%"
    exit /b 0
)

:: Cek keberadaan Google Chrome
where chrome >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" chrome --app="%APP_URL%"
    exit /b 0
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%APP_URL%"
    exit /b 0
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app="%APP_URL%"
    exit /b 0
)

:: Default browser
start "" "%APP_URL%"
exit /b 0
