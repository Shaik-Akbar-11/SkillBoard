# API documentation

Prefix: /api/v1. JSON unless response status is 204.
All POST requests require X-SkillBoard-Request: 1.
Protected requests also require Authorization: Bearer <accessToken>.

| Method | Path | Access |
|---|---|---|
| GET | /health/live | Public |
| GET | /health | Public, returns 503 when MongoDB unavailable |
| POST | /auth/register | Public; creates student only |
| POST | /auth/login | Public |
| POST | /auth/refresh | Refresh cookie |
| POST | /auth/logout | Refresh cookie or active bearer token |
| GET | /auth/me | Authenticated |
| POST | /auth/change-password | Authenticated |
| GET | /student/dashboard | STUDENT |
| GET | /hod/dashboard | HOD |
| GET | /admin/dashboard | ADMIN |
| POST | /admin/hods | ADMIN |

Registration and HOD creation: fullName, email, password. Password at least 12 characters, maximum 72 UTF-8 bytes.
Login: email, password. Returns accessToken, expiresIn (seconds), and user (id, fullName, email, role). The refresh cookie is set via Set-Cookie.
Refresh: no body; rotates cookie and returns a new access token.
Change-password: currentPassword, newPassword. Returns 204 and revokes sessions.
Logout: 204, expires cookie and revokes session.
Errors: 400 invalid input; 401 invalid credentials/expired session; 403 forbidden; 409 email conflict; 429 throttled; 503 database unavailable.
