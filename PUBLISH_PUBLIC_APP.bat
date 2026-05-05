@echo off
cd /d "%~dp0"
start "Publish Firebase DMS" powershell -NoExit -ExecutionPolicy Bypass -Command "& { .\INSTALL_FIREBASE_TOOLS.ps1; .\deploy-to-firebase-hosting.ps1 }"
