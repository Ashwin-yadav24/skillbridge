# SkillBridge AI — Resume Bullets & Technical Interview Preparation

## Resume Bullet Points (Verified Against Implemented Code)

1. **Engineered a full-stack AI career guidance & skill-gap analysis platform** using **Next.js 16 (App Router), TypeScript, Express 5, MongoDB Atlas, and Clerk RBAC**, implementing 19 Mongoose models, deterministic weighted skill-gap scoring, and an admin console with CSV/JSON/Excel bulk imports.
2. **Built a grounded RAG Career Assistant and Gemini resume extraction pipeline** featuring PDF/DOCX magic-byte upload validation, Zod schema enforcement, configurable document chunking with cosine-similarity retrieval, prompt-injection safeguards, and automated **59/59 backend integration/unit tests** alongside **GitHub Actions CI/CD**.
3. **Designed a deterministic course recommendation engine and official portal redirection layer** supporting Skill India Digital Hub (SIDH), KaushalVerse NQR, and NSDC with strict HTTPS allowlist validation, student progress/reassessment tracking, and production hardening (`trust proxy`, NoSQL sanitization, correlation IDs).

---

## Core Technical Explanations (SDE Interview Guide)

- **Why MERN + Next.js?** Next.js App Router gives fast SSR/static landing pages, clean file-based routing, and React 19 UI ergonomics, while a separate Express + TypeScript backend keeps AI calls, Multer uploads, Mongoose models, and rate limiting cleanly decoupled and independently deployable on Render.
- **Why MongoDB?** Occupations, resumes, competency snapshots, and multi-stage career roadmaps have nested, evolving structures; storing immutable `competencyResults[]` snapshots inside `SkillGapAnalysis` ensures historical reports never silently mutate when catalogue requirements change.
- **Why Clerk?** Offloads password hashing, MFA, OAuth, and session rotation while providing JWT verification (`@clerk/express`) on the backend. Authorization roles (`student` vs `admin`) and `accountStatus` are always read from MongoDB, never trusted from client bodies.
- **Why Gemini & Deterministic Scoring Separation?** Gemini excels at unstructured extraction (PDF resumes) and natural-language explanations (RAG assistant, roadmap guidance), whereas match percentages and course rankings must be **100% deterministic, reproducible, and auditable** — so all scoring runs in pure TypeScript without LLM math.
- **How does RAG work?** Admin-ingested documents are cleaned, split into overlapping chunks (`KnowledgeChunk`), embedded via Gemini, and retrieved via cosine similarity (or keyword fallback when Atlas Vector Search is not configured). Retrieved chunks are passed to Gemini as untrusted context with source citations.
- **What are the government data limitations?** There is no confirmed unrestricted public government API for live PMKVY course seats/batches, so SkillBridge AI never fabricates live availability or course-specific URLs and instead redirects students to verified official portals (SIDH, KaushalVerse, NSDC).

## Common Interview Questions & Concise Answers

- **Architecture**: *How do you prevent an AI outage from breaking core flows?* Deterministic scoring, course recommendations, and portal redirection work without Gemini, and roadmap/RAG services catch Gemini `503`/schema errors with safe fallbacks.
- **Database**: *How do you prevent duplicate skills?* `Skill.normalizedName` is unique-indexed, and `skillNormalizationService` normalizes casing/whitespace/synonyms while explicitly keeping distinct technologies like `Java` and `JavaScript` separate.
- **Security**: *How do you secure uploads and admin routes?* Uploads enforce 5 MB limits, MIME/extension checks, and `%PDF-` / `PK` magic-byte verification; admin routes require Clerk JWT + MongoDB-backed `role === "admin"` + `accountStatus === "active"`, plus NoSQL `$`/`.` key stripping and Zod validation.
- **Testing**: *How did you verify correctness?* Pure unit tests cover matching edge cases (`Java` vs `JavaScript`, zero weights, empty lists), and integration tests verify `401`/`403` ownership guards, duplicate prevention, and immutable historical snapshots against MongoDB Atlas.
