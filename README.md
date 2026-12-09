# SkillBridge AI

AI-powered career guidance, deterministic PMKVY skill-gap analysis, personalized career roadmap, RAG career assistant, and official government portal redirection platform.

## 1. Architecture Overview

- **Frontend (`client/`)**: Next.js 16 (App Router, Turbopack), TypeScript, Tailwind CSS, Clerk (`@clerk/nextjs`), Recharts.
- **Backend (`server/`)**: Express 5, TypeScript, Mongoose (MongoDB Atlas), Clerk (`@clerk/express`), Google Gemini (`@google/genai`), Zod v4, Helmet, CORS, `express-rate-limit`, Multer (`memoryStorage`).
- **Core Modules**:
  - **Phases 1–4**: Foundation, Clerk auth, private resume upload (PDF/DOCX with magic-byte validation) & Gemini structured extraction.
  - **Phase 5**: Occupation, Skill, Sector & `OccupationSkill` database + CSV/JSON/Excel importer with dry-run preview & import history.
  - **Phase 6**: Deterministic weighted skill-gap analysis engine (`SkillGapAnalysis`) with historical snapshots.
  - **Phase 7**: Course & Training Centre catalogue, deterministic skill-to-course recommendations, and geospatial centre lookup.
  - **Phase 8**: Career recommendations (`CareerRecommendation`) & personalized multi-stage career roadmaps (`CareerRoadmap`) with Gemini explanations.
  - **Phase 9**: RAG-based Career Assistant (`/assistant`), `KnowledgeDocument` / `KnowledgeChunk` ingestion, and `ChatConversation` history.
  - **Phase 10**: Student progress tracking (`StudentSkillProgress`, `CourseProgress`, `StudentProject`, `ProgressActivity`, `Notification`) & skill-gap reassessment comparison.
  - **Official Portal Redirection**: Direct navigation from courses, occupations, and centres to Skill India Digital Hub (`SIDH`), KaushalVerse (`NQR`), and `NSDC`.
  - **Phase 11**: Admin dashboard (`/admin`), student/skills/knowledge management, security hardening, and full-suite automated tests.

## 2. Environment Variables

### Backend (`server/.env`)
| Variable | Required | Purpose |
|---|---|---|
| `PORT` | Yes | API port (default `5001`) |
| `NODE_ENV` | Yes | `development` or `production` |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `CLIENT_URL` | Yes | Comma-separated allowed frontend origin(s) for CORS |
| `CLERK_SECRET_KEY` | Yes | Clerk backend secret key |
| `CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key |
| `GEMINI_API_KEY` | Yes | Google Gemini API key (server-side only) |
| `ARCJET_KEY` | Optional | Arcjet WAF/rate-limit key when `@arcjet/node` is enabled |

### Frontend (`client/.env.local`)
| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Backend API base URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk frontend publishable key |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key for Next.js middleware |

## 3. Data Provenance, Gemini & Official Portal Limitations

- **No Unrestricted Live Government API**: Currently, there is no confirmed unrestricted public government API for the full PMKVY course and training-centre catalogue. SkillBridge AI therefore uses curated/imported records plus **Official Portal Redirection** to:
  - Skill India Digital Hub: `https://www.skillindiadigital.gov.in/`
  - KaushalVerse NQR Repository: `https://kaushalverse.ncvet.gov.in/homepage/repository`
  - NSDC: `https://nsdcindia.org/`
- **Demo vs Verified Records**: Demo records are explicitly badged `DEMO`. Unverified courses do not display unverified NSQF levels/durations, and unverified training centres do not fabricate addresses, contact details, or seat availability.
- **Gemini Usage**: Used strictly on the backend for resume extraction, career explanations, roadmap prose, embeddings, and RAG responses. Deterministic skill-gap scoring and course ranking never depend on Gemini.
- **MongoDB Vector Search**: If a MongoDB Atlas Vector Search index is not configured in your cluster, RAG retrieval automatically uses the documented keyword/text fallback without claiming live vector search.

## 4. Role-Based Access Control & Admin Provisioning

- Roles (`student` | `admin`) and `accountStatus` (`active` | `suspended`) are stored in MongoDB (`User` model) and enforced server-side in `requireRole("admin")`.
- Client-provided role fields are never trusted, and there is **no public admin registration endpoint**.
- **Provisioning the First Administrator**:
  1. Sign up normally via Clerk on `/sign-up` so the `User` document is created in MongoDB (`role: "student"`).
  2. In MongoDB Atlas (or `mongosh`), promote that specific user record:
     ```js
     db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })
     ```

## 5. Security & DDoS Protection Notes

- **API Hardening**: `X-Request-Id` correlation headers, `helmet()`, strict CORS allowlist, `express.json({ limit: "10mb" })`, recursive NoSQL `$`/`.` operator sanitization (`sanitizeNoSqlInput`), Zod v4 validation, `app.set("trust proxy", 1)` for Render/reverse proxies, and safe production error responses (no stack traces).
- **File Upload Security**: Multer `memoryStorage` (5 MB limit), MIME + extension allowlist (`.pdf`, `.docx`), and magic-byte signature verification (`%PDF-` / `PK\x03\x04`) stored in private directories.
- **Arcjet & Network DDoS**: `server/src/middleware/arcjet.ts` provides a centralized policy hook alongside `express-rate-limit`. Application-layer rate limiting alone does **not** mitigate volumetric L3/L4/L7 DDoS floods — deploy behind a CDN/WAF (e.g., Cloudflare, Vercel Edge, or Render DDoS protection).

## 6. Running & Testing

### Start Development Servers
```bash
# Backend
cd server && npm install && npm run dev

# Frontend
cd client && npm install && npm run dev
```

### Automated Tests & Builds
```bash
# Backend TypeScript build
cd server && npm run build

# Backend tests (all phases + Phase 11 security/admin)
cd server && npx tsx --test src/tests/*.test.ts

# Frontend TypeScript, ESLint, unit tests & production build
cd client && npx tsc --noEmit && npm run lint && node --test tests/*.test.mjs && npm run build
```
