@echo off
cd /d "%~dp0"
start "Firebase DMS Server" powershell -ExecutionPolicy Bypass -File ".\run-local-server.ps1"
timeout /t 2 >nul
start "" http://127.0.0.1:4173
