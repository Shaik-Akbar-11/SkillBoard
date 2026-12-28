# SkillBoard

College coding performance and analytics platform.

## Tech Stack
- **Frontend:** React 19, Vite 6, React Router, Tailwind CSS (`frontend/`)
- **Backend:** Node.js, Express.js (`backend/`)
- **Authentication:** JWT access tokens (15m) + rotating HttpOnly refresh cookies (30d), `bcryptjs` password hashes, role-based access (`STUDENT`, `HOD`, `ADMIN`), CSRF request guard (`X-SkillBoard-Request: 1`)
- **Database:** MongoDB with Mongoose

> The previous Spring Boot (Java) backend is archived safely in `backend-java/`.

## Student Module (4 Nav Tabs)
1. **Profile (`/student`)** — Edit roll number, branch, section, year, and coding handles (`LeetCode`, `CodeChef`, `Codeforces`, `GitHub`), sync live stats, view difficulty breakdown, rating charts, score breakdown, and export PDF report.
2. **Leaderboard (`/student/leaderboard`)** — Rankings across **Section**, **Branch**, and **College**, with podium highlights, search, and quick Compare links.
3. **Contests (`/student/contests`)** — Contests attended across **LeetCode**, **CodeChef**, and **Codeforces**, personal contest history, and contest participant leaderboards.
4. **Head to Head (`/student/head-to-head`)** — Peer search and side-by-side comparison across 3 sub-tabs:
   - **Platform-wise Comparison**
   - **Contest-wise Comparison** (including shared contests)
   - **GitHub-wise Comparison**

## Run Locally

### 1. Backend (`backend/`)
```powershell
cd backend
Copy-Item .env.example .env
# Edit .env: set MONGODB_URI and a 32+ char JWT_SECRET
npm install
npm run dev
```

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to `http://127.0.0.1:8080`.

## Tests & Build
```powershell
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```
