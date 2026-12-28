# Authentication — Phase 2

## Accounts and roles

- Public registration always creates STUDENT, regardless of supplied extra JSON properties.
- Initial ADMIN is provisioned on first startup with explicit environment variables. No hardcoded administrator or public privilege signup.
- ADMIN can create HOD accounts from the admin page or POST /api/v1/admin/hods. HODs should change their initial password after signing in.
- Student email-domain validation is optional; email ownership and verified academic enrollment are **not implemented** yet. Phase 3 adds academic relationships, and verification must precede a real college rollout.

## Sessions
- BCrypt (cost 12) hashes passwords. API profiles never return hashes.
- HS256 JWT, 15-minute lifetime, issuer and audience checks. Signing secret is at least 32 random bytes in Base64.
- JWT access token stays in React memory, not localStorage.
- Random, 256-bit opaque refresh secret is stored in an HttpOnly, SameSite=Lax cookie. MongoDB stores only its SHA-256 hash.
- Refresh tokens rotate atomically. Absolute session lifetime: 30 days; the session is not extended on every refresh.
- Every protected API request also checks active MongoDB session and current user role. Revoking a session stops its JWTs on subsequent requests.
- Sign out removes the session and clears the cookie; password changes invalidate the credential version and revoke all user sessions.
- Browser refresh and page reopening can restore the session via the refresh cookie if the cookie is accepted by the browser.
- Login, registration and refresh throttles are in-memory, per remote address, for this single-instance development foundation. Harden for shared NAT, proxies and distributed production before rollout.
- Browser mutations require X-SkillBoard-Request: 1. CORS admits only configured exact origins, and credentialed calls are enabled. CSRF is disabled in Spring Security because of this custom-header guard and bearer authorization design. Do not add cookie-authenticated endpoints without preserving the guard.
- HTTPS is required for production. The refresh cookie is Secure by default. Only turn this off for local HTTP development.

## Deployment
For production prefer a same-origin reverse proxy for /api/v1, or same-site HTTPS frontend/backend custom domains with explicitly configured CORS. SameSite=Lax cookies generally do not persist across unrelated sites (e.g., default vercel.app and onrender.com hostnames). The development Vite proxy is already configured.

## Known boundaries
No password reset email, email ownership verification, MFA, real academic data, or department-scoped data is implemented. There is no live Atlas verification. Before production use, validate login throttling, security config, browser/session behavior, role checks, deployment cookie settings, and end-to-end MongoDB flow.
