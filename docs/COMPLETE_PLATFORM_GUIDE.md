# SkillBridge AI — Complete Platform Documentation

This document explains the **UI**, **backend architecture**, **AI/RAG pipelines**, **voice & website assistant**, **database models**, and **every library/service** used in SkillBridge AI.

---

## 1. System Architecture

SkillBridge AI is a full-stack career guidance and PMKVY skill-gap analysis platform split into an independent **Next.js App Router** frontend (deployed on Vercel) and an **Express + TypeScript** backend (deployed on Render) backed by **MongoDB Atlas**.

```mermaid
flowchart TB
  User["Student / Admin Browser"]

  subgraph Frontend["Frontend (Next.js 16.4.6 — Vercel)"]
    UI["App Router Pages & Components"]
    Guide["WebsiteGuideWidget (Chat + Web Speech STT/TTS)"]
    ClerkFE["ClerkProvider (@clerk/nextjs)"]
  end

  subgraph Backend["Backend (Express 5.3.0 + TypeScript — Render)"]
    Security["Helmet + CORS + Rate Limit + Arcjet + NoSQL Sanitizer"]
    Routes["REST APIs (/api/*)"]
    Services["Domain & AI Services"]
  end

  subgraph External["External Services & Data"]
    Mongo["MongoDB Atlas (Mongoose 9.13.0 — 23 Models)"]
    Gemini["Google Gemini API (@google/genai)"]
    ClerkBE["Clerk Auth & Webhooks (Svix)"]
    Resend["Resend Email SDK"]
    Portals["Official Portals (SIDH, KaushalVerse NQR, NSDC)"]
  end

  User --> UI
  User --> Guide
  UI --> ClerkFE
  UI -->|"HTTPS + Bearer JWT"| Security
  Guide -->|"/api/website-assistant/*"| Security
  Security --> Routes --> Services
  Services --> Mongo
  Services --> Gemini
  ClerkBE -->|"Webhook (/api/webhooks/clerk)"| Routes
  Services --> Resend
  UI -->|"External Redirect (target=_blank)"| Portals
```

---

## 2. Complete Technology Stack

### Frontend (`client/package.json`)
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **Next.js** | `16.4.6` | App Router, SSR/Static pages, routing (`client/app/`) |
| **React / React DOM** | `19.3.0` | Component rendering and hooks |
| **TypeScript** | `^5` | Static type safety across frontend |
| **Tailwind CSS** | `4.3.3` | Utility-first styling + light/dark theme tokens (`globals.css`) |
| **shadcn/ui & `@base-ui/react`** | `4.23.0` / `1.9.0` | Accessible UI primitives (cards, badges, dialogs, inputs) |
| **`@clerk/nextjs`** | `^7.10.8` | Authentication, OAuth (Google/GitHub), email/password, password reset |
| **`recharts`** | `^3.11.1` | Analytics charts on Dashboard, Skill Analysis, and Progress pages |
| **`lucide-react`** | `^1.79.0` | Iconography across UI and floating guide widget |
| **Browser Web Speech API** | Native | Speech-to-Text (`SpeechRecognition`) & Text-to-Speech (`speechSynthesis`) |

### Backend (`server/package.json`)
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **Node.js + Express** | `^5.3.0` | REST API server and middleware pipeline |
| **TypeScript** | `^7.0.2` | Strict backend typing compiled via `tsc` |
| **Mongoose** | `^9.13.0` | MongoDB Atlas ODM, schemas, indexes, and aggregations |
| **Zod** | `^4.6.7` | Request validation, environment validation, and Gemini output validation |
| **`@clerk/express`** | `^2.1.97` | Backend JWT verification and role-based access control |
| **`@google/genai`** | `^3.6.1` | Resume extraction, RAG answers, roadmaps, and website guide |
| **`@arcjet/node`** | `^1.17.0` | Bot/shield protection and route-level rate limiting |
| **`helmet` & `express-rate-limit`** | `^8.3.0` / `^8.7.5` | HTTP security headers and IP rate limiting |
| **`multer`** | `^2.5.0` | Multipart file uploads (resumes, knowledge docs, CSV/Excel imports) |
| **`pdf-parse` & `mammoth`** | `^1.1.1` / `^1.13.0` | Text extraction from PDF and DOCX resumes/documents |
| **`csv-parse` & `xlsx`** | `^7.0.3` / `^0.18.5` | Bulk occupation, course, and opportunity imports |
| **`svix` & `resend`** | `^2.11.2` / `^6.43.0` | Clerk webhook signature verification & password-reset email delivery |

---

## 3. Frontend UI & How Every Page Works

### Theme & Global Shell
- **Root Layout ([`client/app/layout.tsx`](../client/app/layout.tsx))**: Wraps the app in `<ClerkProvider>`, applies Google Fonts (`Plus Jakarta Sans` and `Space Mono`), initializes `ThemeProvider` (light mode cream/blue/navy vs. dark mode charcoal `#171717` / `#1C252E` / `#23F7DD`), and mounts `<WebsiteGuideWidget />` globally.
- **Route Protection ([`client/proxy.ts`](../client/proxy.ts))**: Keeps `/`, `/sign-in`, `/sign-up`, `/forgot-password`, `/sso-callback`, and `/api/health` public while protecting student and admin routes.
- **API Client ([`client/services/api-client.ts`](../client/services/api-client.ts))**: Centralized typed `fetch` wrapper attaching Clerk Bearer tokens and targeting `NEXT_PUBLIC_API_URL`.

### Public Pages
- **`/` (`client/app/page.tsx`)**: Landing page with hero showcase, feature overview, how-it-works flow, PMKVY overview, FAQ, light/dark toggle, and welcome tour modal for newly signed-up users (`?welcome=1`).
- **`/sign-in` & `/sign-up`**: Clerk-powered authentication supporting Google OAuth, GitHub OAuth, and manual Email + Password with redirect to `/`.
- **`/forgot-password`**: Uses Clerk's native `resetPasswordEmailCode` flow (`sendCode` → `verifyCode` → `submitPassword`) with Resend email delivery.
- **`/sso-callback`**: Handles OAuth redirect completion cleanly back into the app.

### Student Dashboard Pages (`client/app/(dashboard)/`)
- **`/dashboard`**: Shows latest skill-match score, active roadmap progress, recent recommendations, and next recommended actions.
- **`/resume`**: Upload PDF/DOCX resumes (max 5 MB). Backend parses text, Gemini extracts structured skills/education/experience/projects, and the student reviews/confirms extracted skills before analysis.
- **`/opportunities` & `/opportunities/[id]`**: Searchable, filterable catalogue of occupations and verified official skilling/PMKVY opportunities (filters for sector, NSQF level, PMKVY association, enrolment status, and semantic search) with direct external links (`target="_blank" rel="noopener noreferrer"`) to official portals.
- **`/skill-analysis`**: Compares confirmed resume skills against a selected occupation using the **deterministic** weighted matching engine (`Matched = 1.0`, `Partial = 0.5`, `Missing = 0.0`) and displays per-competency evidence and gap breakdowns.
- **`/courses` & `/courses/[id]`**: Browse skilling courses ranked deterministically against missing/partial skills, clearly distinguishing `demo` vs `verified` data, with smart official portal redirection (**Visit Official Portal ↗**).
- **`/centres` & `/centres/[id]`**: Search training centres by city, district, state, PIN code, or scheme without fabricating seat availability.
- **`/roadmap`**: Generates and tracks multi-stage career roadmaps (tasks, milestones, estimated durations, and completion status).
- **`/assistant`**: Personal RAG Career Assistant backed by `ChatConversation` history, student context (latest analysis & roadmap), and cited knowledge-base chunks.
- **`/progress`, `/progress/skills`, `/progress/courses`, `/projects`**: Manual skill-level tracking, course completion tracking, practical project portfolio (with GitHub/live URL validation), and skill-gap reassessment comparison.
- **`/profile`**: Account settings and profile management.

### Admin Pages (`client/app/(dashboard)/admin/`)
Protected by backend Clerk role checks (`admin` / `super_admin`):
- **`/admin`**: Live MongoDB aggregation stats and recent platform activity.
- **`/admin/students`**: Search students, inspect account status, and suspend/reactivate accounts.
- **`/admin/occupations` & `/admin/skills`**: Manage sectors, occupations, QP/NOS references, skills, aliases/synonyms, and competency weights.
- **`/admin/courses` & `/admin/centres`**: Manage courses, training centres, verification statuses, and approved HTTPS official portal links.
- **`/admin/knowledge`**: Upload PDF/DOCX/CSV/TXT documents into the RAG knowledge base, monitor chunking/embeddings, and re-index or delete documents.

---

## 4. Floating Website Guide & Voice Assistant

Implemented in [`client/components/shared/website-guide-widget.tsx`](../client/components/shared/website-guide-widget.tsx) and backed by [`server/src/routes/websiteAssistant.ts`](../server/src/routes/websiteAssistant.ts), [`server/src/services/websiteGuideService.ts`](../server/src/services/websiteGuideService.ts), and [`server/src/data/websiteKnowledge.ts`](../server/src/data/websiteKnowledge.ts).

1. **Floating Launcher & Chat Panel**:
   - Fixed bottom-right launcher (automatically offset on `/assistant` so it never covers page controls), first-time visitor dot (`localStorage`), online/ready status indicator (`GET /api/website-assistant/status`), welcome message, 6 suggested questions, and clickable internal `<Link>` navigation buttons.
2. **Context-Aware Grounded AI**:
   - Sends `{ message, currentPage, conversationId, history }` to `POST /api/website-assistant/chat`.
   - `retrieveWebsiteContext(currentPage, message)` selects the current page's documentation plus top matching pages from `WEBSITE_KNOWLEDGE_BASE`.
   - Gemini generates a Zod-validated JSON response (`answer`, `suggestedActions`, `relatedPages`), with all returned routes sanitized against `VALID_ROUTES` and a grounded `buildGroundedFallback()` if Gemini is unavailable.
3. **Voice Input (STT) & Voice Output (TTS)**:
   - **Speech-to-Text**: Uses `window.SpeechRecognition || window.webkitSpeechRecognition` (`en-IN`), placing recognized speech into the input box for user review before sending. Handles permission denied, no-speech, unsupported browsers, and Brave's default block of Google's speech endpoint.
   - **Text-to-Speech**: Uses `window.speechSynthesis` with per-message **Listen / Pause / Resume / Stop** controls, speed selector (`0.9x`, `1.0x`, `1.25x`), and OS/browser English/Hindi voice selection. Automatically stops when the panel closes or minimizes.

---

## 5. Backend Architecture & Request Lifecycle

In [`server/src/app.ts`](../server/src/app.ts), every request passes through:
1. **Security & Parsing**: `helmet()`, CORS allowlist (`CLIENT_URL`), `requestIdMiddleware`, `clerkMiddleware()`, global `express-rate-limit`, raw-body Clerk webhook route (`/api/webhooks`), `express.json({ limit: "10mb" })`, and `sanitizeNoSqlInput`.
2. **Route Groups**:
   - `/api/health` — Service & DB health check.
   - `/api/users` & `/api/notifications` — Clerk user sync and in-app notifications.
   - `/api/resumes` — Resume upload, parsing (`pdf-parse`/`mammoth`), Gemini extraction, and skill confirmation.
   - `/api/occupations`, `/api/opportunities`, `/api/courses`, `/api/centres` — Public catalogue & official portal discovery APIs.
   - `/api/analysis` — Deterministic skill-gap calculation & historical snapshots.
   - `/api/recommendations` & `/api/roadmaps` — Deterministic course scoring + Gemini explanations & personalized roadmaps.
   - `/api/assistant` & `/api/search` — Authenticated RAG Career Assistant & semantic search.
   - `/api/website-assistant` — Public/authenticated Website Guide Chatbot API.
   - `/api/progress` & `/api/projects` — Student progress tracking, project links, and reassessment comparison.
   - `/api/admin/*` — Role-protected admin CRUD, bulk CSV/JSON/Excel imports, and knowledge-base ingestion.
3. **Error Handling**: `notFoundHandler` and `globalErrorHandler` (prevents stack-trace leaks in production).

---

## 6. Database Models (23 Mongoose Models)

Located in `server/src/models/`:
- **Core Users & Notifications**: `User`, `Notification`
- **Resumes & Analysis**: `Resume`, `SkillGapAnalysis`
- **Occupation & Skill Catalogue**: `Sector`, `Skill`, `Occupation`, `OccupationSkill`
- **Courses, Centres & Official Opportunities**: `Course`, `CourseSkill`, `TrainingCentre`, `Opportunity`, `ImportHistory`
- **Recommendations & Roadmaps**: `CourseRecommendation`, `CareerRecommendation`, `CareerRoadmap`
- **RAG & Assistant**: `KnowledgeDocument`, `KnowledgeChunk`, `ChatConversation`
- **Student Progress**: `StudentSkillProgress`, `CourseProgress`, `StudentProject`, `ProgressActivity`

---

## 7. Security & Official Data Rules

- **Authentication & RBAC**: Clerk JWTs verified on the backend (`requireAuth`, `requireAdmin`); roles are never trusted from request bodies.
- **Rate Limiting & Abuse Protection**: `arcjetProtect` (`@arcjet/node`) + `express-rate-limit` protect AI generation, RAG chat, resume uploads, and public search endpoints.
- **NoSQL & Upload Safety**: `sanitizeNoSqlInput` strips `$`/`.` operators; `multer` restricts file types and sizes; student resumes are kept private and never indexed into the shared RAG knowledge base.
- **Official Data Integrity**: Skills, match scores, and course rankings are computed deterministically without Gemini; demo data is explicitly labelled; official portal links are restricted to approved HTTPS domains (`skillindiadigital.gov.in`, `kaushalverse.ncvet.gov.in`, `nsdcindia.org`) without fake "Apply Now" / "Enroll Now" buttons.
