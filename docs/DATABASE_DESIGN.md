# Database design

Phase 2 uses MongoDB collections:
- users: _id, unique normalized email, fullName, passwordHash, role, status, credentialVersion, createdAt.
- refresh_tokens: session _id, indexed userId, tokenHash (SHA-256), credentialVersion, expiresAt (TTL index).
Spring Data creates declared indexes at startup. Verify indexes against the target MongoDB database before deployment. Password and refresh-token secrets are never stored as plaintext in collections. No academic, platform or ranking collection is implemented yet.
