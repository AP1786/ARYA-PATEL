param(
  [string]$ProjectId = "dissertation-system-2026"
)

$ErrorActionPreference = "Stop"
$env:Path = "C:\Program Files\nodejs;$env:APPDATA\npm;$env:Path"

function Resolve-CommandPath {
  param([string]$CommandName)
  $command = Get-Command $CommandName -ErrorAction SilentlyContinue
  if ($command) {
    return $command.Source
  }

  $commonPaths = switch ($CommandName) {
    "firebase" { @("$env:APPDATA\npm\firebase.cmd", "$env:APPDATA\npm\firebase.ps1") }
    "npm" { @("$env:ProgramFiles\nodejs\npm.cmd") }
    "node" { @("$env:ProgramFiles\nodejs\node.exe") }
    default { @() }
  }

  foreach ($path in $commonPaths) {
    if (Test-Path $path) {
      return $path
    }
  }

  return $null
}

$firebase = Resolve-CommandPath "firebase"
if (-not $firebase) {
  Write-Host "Firebase CLI is not installed yet." -ForegroundColor Yellow
  Write-Host "Run INSTALL_FIREBASE_TOOLS.ps1 first, then run this script again." -ForegroundColor Yellow
  exit 1
}

Write-Host "Checking Firebase login..." -ForegroundColor Cyan
$projectAccess = & $firebase projects:list --json 2>$null
if ($LASTEXITCODE -ne 0 -or -not $projectAccess) {
  Write-Host "You are not logged in to Firebase CLI yet." -ForegroundColor Yellow
  Write-Host "A browser window may open for Google sign-in." -ForegroundColor Yellow
  & $firebase login
  if ($LASTEXITCODE -ne 0) {
    throw "Firebase login was not completed."
  }
}

Write-Host "Deploying hosting for project $ProjectId..." -ForegroundColor Cyan
& $firebase deploy --only hosting --project $ProjectId
if ($LASTEXITCODE -ne 0) {
  throw "Firebase Hosting deployment failed."
}

$urls = @(
  "https://$ProjectId.web.app",
  "https://$ProjectId.firebaseapp.com"
)

Write-Host ""
Write-Host "Deployment complete. Share either of these links:" -ForegroundColor Green
$urls | ForEach-Object { Write-Host " - $_" -ForegroundColor Green }

Start-Process $urls[0] | Out-Null
