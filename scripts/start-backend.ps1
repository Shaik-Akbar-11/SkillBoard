$ErrorActionPreference = 'Stop'
if (-not (Get-Command mvn -ErrorAction SilentlyContinue)) { throw 'Install Maven and add it to PATH.' }
if (-not (Get-Command javac -ErrorAction SilentlyContinue)) { throw 'Install JDK 21, not only the Java runtime.' }
if (-not $env:JWT_SECRET) { throw 'Set JWT_SECRET to a Base64-encoded secret of at least 32 random bytes. See docs/PHASE_02_SETUP.md.' }
if (-not $env:MONGODB_URI) { $env:MONGODB_URI = 'mongodb://localhost:27017/skillboard' }
Push-Location "$PSScriptRoot/../backend"
try {
    mvn spring-boot:run
    if ($LASTEXITCODE -ne 0) { throw 'Backend failed' }
} finally { Pop-Location }
