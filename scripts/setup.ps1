$ErrorActionPreference = 'Stop'
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw 'Install Node.js and npm.' }
if (-not (Get-Command javac -ErrorAction SilentlyContinue)) { throw 'Install JDK 21.' }
if (-not (Get-Command mvn -ErrorAction SilentlyContinue)) { throw 'Install Maven.' }
Push-Location "$PSScriptRoot/../frontend"
try { npm ci; if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' } } finally { Pop-Location }
Write-Host 'Frontend dependencies installed. Configure MongoDB and JWT_SECRET using docs/PHASE_02_SETUP.md.'
