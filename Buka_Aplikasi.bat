@echo off
title Aqua Spartan Swimming Club
echo ============================================================
echo   AQUA SPARTAN SWIMMING CLUB - SISTEM MANAJEMEN ^& SPP
echo ============================================================
echo   Membuka aplikasi dalam mode desktop...
echo.

set "APP_FILE=%~dp0index.html"
set "APP_URL=file:///%APP_FILE:\=/%"

:: Cek keberadaan Microsoft Edge
where msedge >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" msedge --app="%APP_URL%"
    exit /b 0
)

:: Cek di Program Files untuk Edge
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

:: Default browser jika Edge/Chrome app mode tidak ditemukan
start "" "%APP_FILE%"
exit /b 0
