# SkillBridge AI

AI-powered career guidance, deterministic PMKVY skill-gap analysis, personalized career roadmap, RAG career assistant, and official government portal redirection platform.

- **Live Frontend (Vercel)**: https://skillbridge-beige-five.vercel.app
- **Backend API (Render)**: https://skillbridge-bqb1.onrender.com

## Architecture

```mermaid
flowchart LR
    U[Student / Admin Browser] --> V[Next.js 16 on Vercel]
    V -->|Clerk JWT + REST| R[Express 5 + TypeScript on Render]
    R --> M[(MongoDB Atlas)]
    R --> G[Google Gemini API]
    R --> C[Clerk Auth]
    V -.->|Safe External Links| P[SIDH / KaushalVerse / NSDC]
```

## Key Features
- **Resume Parsing & Skill Extraction**: Private PDF/DOCX upload with magic-byte validation and Gemini structured extraction.
- **Occupation & Course Catalogues**: Verified/demo/imported records with CSV, JSON, and Excel bulk imports, dry-run preview, and import history.
- **Deterministic Skill-Gap Engine**: Weighted match scoring (`Matched: 1.0`, `Partial: 0.5`, `Missing: 0.0`) with immutable historical snapshots and skill-gap reassessment comparisons.
- **Official Government Portal Redirection**: Safe navigation to Skill India Digital Hub (`SIDH`), KaushalVerse (`NQR`), and `NSDC` with HTTPS allowlist validation.
- **Personalized Career Roadmaps & RAG Assistant**: Multi-stage learning roadmaps and citation-backed conversational assistant with prompt-injection guards.
- **Progress Tracking & Admin Console**: Student skill/course/project trackers, deduplicated notifications, and role-protected `/admin` dashboard.

## Technology Stack
- **Frontend**: Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Clerk (`@clerk/nextjs`)
- **Backend**: Node.js, Express 5, TypeScript, Mongoose, Zod v4, Helmet, CORS, `express-rate-limit`, Multer, `@clerk/express`, `@google/genai`
- **Database & Infra**: MongoDB Atlas, Vercel, Render, GitHub Actions CI/CD

## Documentation Index
- [System Architecture](ARCHITECTURE.md)
- [Database Schema & ER Diagram](docs/DATABASE_SCHEMA.md)
- [API Reference](docs/API.md)
- [Deployment Guide](DEPLOYMENT.md)
- [Production Launch Checklist](PRODUCTION_CHECKLIST.md)
- [Demo Walkthrough Script](docs/DEMO_SCRIPT.md)
- [Resume Bullets & Interview Prep](docs/INTERVIEW_PREP.md)

## Local Setup & Testing

```bash
# 1. Backend
cd server && cp .env.example .env && npm install && npm run dev

# 2. Frontend
cd client && cp .env.example .env.local && npm install && npm run dev
```

```bash
# Backend build & unit tests
cd server && npm run build && NODE_ENV=test npx tsx --test src/tests/skillMatchingEngine.test.ts src/tests/courseRecommendationEngine.test.ts src/tests/phase8Services.test.ts src/tests/phase9Rag.test.ts src/tests/phase10Progress.test.ts

# Frontend typecheck, lint, unit tests & production build
cd client && npx tsc --noEmit && npm run lint && node --test tests/*.test.mjs && npm run build
```

## Limitations & Future Improvements
- **Government API**: No unrestricted public government API is currently available for live PMKVY course seats/batches; SkillBridge AI redirects students to official portals instead of fabricating live data.
- **Object Storage**: Resumes on ephemeral container hosts (like Render) should be backed by S3/R2 for durable multi-deploy file downloads.
- **Vector Search**: Uses cosine similarity / keyword fallback unless an Atlas Vector Search index is provisioned.
- **Future**: Live employer skill-demand feeds, S3/R2 private file storage, and optional `@arcjet/node` cloud WAF activation.
