# Role permissions — Phase 2

| API or action | Student | HOD | Admin |
|---|---|---|---|
| Login, own profile, password change, logout | Yes | Yes | Yes |
| Student dashboard | Yes | No | No |
| HOD dashboard | No | Yes | No |
| Admin dashboard | No | No | Yes |
| Create HOD account | No | No | Yes |

All other APIs are unavailable (deny by default). Role verification is enforced in the Spring Security filter chain, not just by navigation. The server loads current role from MongoDB for each authenticated request. No cross-student, department, or college data is exposed until scope enforcement is implemented in Phase 3.
