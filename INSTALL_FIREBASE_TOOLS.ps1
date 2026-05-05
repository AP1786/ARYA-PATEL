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

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  throw "winget is not available on this computer, so automatic installation cannot continue."
}

if (-not (Resolve-CommandPath "node")) {
  Write-Host "Installing Node.js LTS..." -ForegroundColor Cyan
  winget install --id OpenJS.NodeJS.LTS --exact --accept-package-agreements --accept-source-agreements
  if ($LASTEXITCODE -ne 0) {
    throw "Node.js installation failed."
  }

  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
}

if (-not (Resolve-CommandPath "npm")) {
  throw "npm is still not available after installing Node.js. Close and reopen PowerShell, then rerun this script."
}

$npm = Resolve-CommandPath "npm"
if (-not (Resolve-CommandPath "firebase")) {
  Write-Host "Installing Firebase CLI..." -ForegroundColor Cyan
  & $npm install -g firebase-tools
  if ($LASTEXITCODE -ne 0) {
    throw "Firebase CLI installation failed."
  }
}

Write-Host "Node.js and Firebase CLI are ready." -ForegroundColor Green
Write-Host "Next run: .\\deploy-to-firebase-hosting.ps1" -ForegroundColor Green
