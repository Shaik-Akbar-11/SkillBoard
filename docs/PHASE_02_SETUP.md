# Phase 2 local setup (Windows)

Install JDK 21, Maven, Node.js 22+, and local MongoDB or use your own Atlas cluster.

From SkillBoard in a PowerShell terminal:
```powershell
cd backend
$env:MONGODB_URI = "mongodb://localhost:27017/skillboard"
$env:MONGODB_DATABASE = "skillboard"
$env:SKILLBOARD_COOKIE_SECURE = "false"
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
```
Keep the JWT signing key in a secure environment secret/password manager for repeat startup. Never copy it to frontend variables or commit it to Git.

Optional first-run admin:
```powershell
$env:BOOTSTRAP_ADMIN_EMAIL = Read-Host "Admin email"
$secure = Read-Host "Admin password (at least 12 characters)" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $env:BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
mvn spring-boot:run
```

If no admin required yet, omit bootstrap variables and run mvn spring-boot:run. After first startup, remove bootstrap variables from deployment. Bootstrap does not reset an existing admin.
For a college email suffix, set STUDENT_EMAIL_DOMAIN to the approved domain before startup. This does not verify email ownership.
Use a local MongoDB database distinct from other projects. For Atlas, use your own URI, authorized IP address and appropriate database user. Do not expose credentials.

In a second PowerShell window:
```powershell
cd frontend
npm ci
npm run dev
```
Open http://localhost:5173. /status shows readiness; /register is student signup; /login accepts all roles.

## Manual acceptance tests
1. Register student, sign in, reload, close and reopen the browser within 30 days, and verify session.
2. Sign out and ensure student route redirects to login; an old access JWT must fail once session is revoked.
3. Sign in as admin and create HOD; sign in as HOD; neither student nor HOD can call admin API.
4. Wrong password, duplicate email, wrong role, and invalid request header return appropriate errors.
5. Change password and verify all previous sessions become invalid.
6. Verify production cookie acceptance with your actual HTTPS domain configuration.
7. Run npm test, npm run build, and mvn clean test package before deploying.
