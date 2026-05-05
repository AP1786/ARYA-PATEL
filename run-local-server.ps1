$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot
Write-Host ""
Write-Host "Starting local server for the Firebase Realtime Dissertation Management System..." -ForegroundColor Cyan
Write-Host "Open this address in your browser:" -ForegroundColor Yellow
Write-Host "http://127.0.0.1:4173" -ForegroundColor Green
Write-Host ""

python -m http.server 4173
