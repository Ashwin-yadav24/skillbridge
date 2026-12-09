# SkillBridge AI — System Architecture

## 1. High-Level Topology
```
[Browser / Student / Admin]
        │
        ▼ (HTTPS)
[Vercel: Next.js 16 App Router (client/)]
  - Clerk Frontend Auth (@clerk/nextjs)
  - Public Landing, Discovery, Dashboard, Admin UI
        │
        ▼ (REST JSON + Clerk Bearer Token)
[Render: Express 5 + TypeScript API (server/)]
  - X-Request-Id, Helmet, CORS Allowlist, Rate Limit, NoSQL Sanitizer
  - Clerk Backend Verification (@clerk/express) + MongoDB RBAC
  - Multer + Magic-Byte File Validation (PDF/DOCX)
  - Deterministic Skill-Gap & Course Recommendation Engines
  - Google Gemini AI (Resume Extraction, Roadmaps, RAG Chat, Embeddings)
        │
        ▼ (TLS / Mongoose)
[MongoDB Atlas]
  - Users, Resumes, Occupations, Skills, Sectors, Courses, TrainingCentres
  - SkillGapAnalyses, CourseRecommendations, CareerRecommendations, CareerRoadmaps
  - KnowledgeDocuments, KnowledgeChunks, ChatConversations
  - StudentSkillProgress, CourseProgress, StudentProjects, ProgressActivities, Notifications
```

## 2. Backend API Groups (`server/src/routes/`)
- **Health**: `GET /api/health`
- **Users**: `GET /api/users/me`, `PATCH /api/users/me`
- **Resumes**: `POST /api/resumes`, `GET /api/resumes`, `GET /api/resumes/:id`, `DELETE /api/resumes/:id`, `POST /api/resumes/:id/reprocess`
- **Occupations**: `GET /api/occupations`, `/search`, `/sectors`, `/:id`, `/:id/skills`
- **Skill-Gap Analysis**: `POST /api/analysis`, `GET /api/analysis`, `/:id`, `/:id/report`, `DELETE /:id`
- **Courses & Centres**: `GET /api/courses`, `/portals`, `/sectors`, `/skills`, `/:id`, `/:id/centres`; `GET /api/centres`, `/search`, `/nearby`, `/:id`, `/:id/courses`
- **Recommendations & Roadmaps**: `/api/recommendations/courses`, `/api/recommendations/career`, `/api/roadmaps`
- **Assistant & Semantic Search**: `/api/assistant/chat`, `/api/assistant/conversations`, `/api/search`
- **Progress & Projects**: `/api/progress/*`, `/api/projects/*`, `/api/notifications/*`
- **Admin (`requireAuth` + `requireRole("admin")`)**: `/api/admin/overview`, `/api/admin/students`, `/api/admin/occupations`, `/api/admin/skills`, `/api/admin/courses`, `/api/admin/centres`, `/api/admin/knowledge`, `/api/admin/import-history`

## 3. Data Provenance & AI Boundaries
- **Official Portal Redirection**: No unrestricted public government API is assumed; SkillBridge AI links safely to `https://www.skillindiadigital.gov.in/`, `https://kaushalverse.ncvet.gov.in/homepage/repository`, and `https://nsdcindia.org/`.
- **Deterministic Core**: Skill-gap match scores and course coverage rankings are 100% deterministic in TypeScript and never calculated by Gemini.
