# SkillBridge AI — API Reference

All responses use a consistent JSON envelope (`{ success: boolean, data?, message?, requestId? }`) and include `X-Request-Id` response headers.

## Authentication & Authorization
- Protected routes require a Clerk Bearer JWT (`requireAuth`).
- Admin routes additionally enforce `requireRole("admin")`, reading `role` and `accountStatus` directly from MongoDB (`User` model).

## Public & Student Endpoints

| Group | Method & Path | Purpose |
|---|---|---|
| Health | `GET /api/health` | Server status, environment, MongoDB connectivity |
| Users | `GET /api/users/me`, `PATCH /api/users/me` | Fetch or update permitted profile fields (never `role`) |
| Resumes | `POST /api/resumes`, `GET /api/resumes`, `GET /api/resumes/:id`, `DELETE /api/resumes/:id`, `POST /api/resumes/:id/reprocess` | Upload PDF/DOCX (5 MB, magic-byte verified), extract skills via Gemini |
| Occupations | `GET /api/occupations`, `/search`, `/sectors`, `/:id`, `/:id/skills` | Filter by title, sector, NSQF, QP code, PMKVY, verification status |
| Skill Analysis | `POST /api/analysis`, `GET /api/analysis`, `/:id`, `/:id/report`, `DELETE /:id` | Deterministic weighted match scoring & immutable historical snapshots |
| Courses | `GET /api/courses`, `/search`, `/sectors`, `/skills`, `/portals`, `/:id`, `/:id/centres` | Course discovery + resolved official government portal links |
| Centres | `GET /api/centres`, `/search`, `/nearby`, `/:id`, `/:id/courses` | Filter by state, district, city, PIN code, sector, coordinates |
| Recommendations | `POST/GET /api/recommendations/courses`, `GET /:id`, `POST/GET /api/recommendations/career`, `GET /:id` | Deterministic coverage ranking + Gemini explanations |
| Roadmaps | `POST /api/roadmaps/generate`, `GET /api/roadmaps`, `/:id`, `PATCH /:id/stages/:stageId`, `PATCH /:id/status`, `DELETE /:id` | Personalized multi-stage roadmaps & stage completion |
| Assistant & Search | `POST /api/assistant/chat`, `GET/PATCH/DELETE /api/assistant/conversations`, `GET /api/search/*` | RAG career assistant with citations & semantic search |
| Progress | `GET/POST/PATCH/DELETE /api/progress/skills`, `GET/POST/PATCH /api/progress/courses`, `GET/POST/PATCH/DELETE /api/projects`, `POST /api/progress/reassess`, `GET /api/progress/comparison/:occupationId`, `GET /api/progress/overview`, `GET /api/progress/activity`, `GET/PATCH /api/notifications` | Student skill/course/project tracking, reassessment comparison, and reminders |

## Admin Endpoints (`requireAuth` + `requireRole("admin")`)

| Method & Path | Purpose |
|---|---|
| `GET /api/admin/overview` | Live MongoDB aggregation counts, recent imports, recent activity |
| `GET /api/admin/students`, `PATCH /api/admin/students/:id/status` | Search students, view activity summaries, suspend/reactivate accounts |
| `GET/POST/PATCH/DELETE /api/admin/occupations*` | Occupation CRUD, skill mapping, CSV/JSON/Excel import & history |
| `GET/POST/PATCH/DELETE /api/admin/skills*` | Canonical skill & synonym CRUD |
| `GET/POST/PATCH/DELETE /api/admin/courses*`, `PATCH /api/admin/courses/:id/portal` | Course CRUD, imports, and HTTPS-approved official portal link management |
| `GET/POST/PATCH/DELETE /api/admin/centres*` | Training centre CRUD & imports |
| `POST /api/admin/knowledge/ingest`, `GET/DELETE /api/admin/knowledge`, `POST /:id/reindex` | RAG knowledge document ingestion, chunk monitoring & re-indexing |
