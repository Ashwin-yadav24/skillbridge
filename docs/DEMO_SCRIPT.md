# SkillBridge AI — Project Demonstration Script (DEMO DATA)

> **Note:** All sample student details and demo course/occupation records below are **DEMO DATA** for walkthrough purposes.

## End-to-End Walkthrough (13 Steps)

1. **Visit Landing Page (`/`)**: Observe the hero 3D dashboard preview, falling particle canvas, feature overview, and demo data disclosure banner.
2. **Sign Up / Sign In (`/sign-up`, `/sign-in`)**: Authenticate via Clerk; the backend automatically provisions a `student` record in MongoDB on first `/api/users/me` call.
3. **Upload Resume (`/resume`)**: Upload a sample PDF/DOCX resume (e.g., *Demo Student: React, Node.js, SQL, Git*). Multer validates MIME, extension, 5 MB limit, and `%PDF-` / `PK` magic bytes.
4. **AI Skill Extraction**: Gemini extracts structured skills, education, and experience into MongoDB (`Resume.parsedData`).
5. **Review Extracted Skills (`/skill-analysis`)**: Student reviews and confirms resume-identified skills (clearly labeled as resume-identified, not certified proficiency).
6. **Select Occupation (`/opportunities` or `/skill-analysis`)**: Choose a target occupation (e.g., *Full Stack Web Developer* or an imported NQR/QP role).
7. **Deterministic Skill-Gap Analysis (`/skill-analysis`)**: Backend computes the weighted match score (`Matched = 1.0`, `Partial = 0.5`, `Missing = 0.0`) without Gemini in the scoring loop and saves an immutable snapshot.
8. **Course Recommendations (`/courses`)**: Generate deterministic course recommendations ranked by missing-skill coverage.
9. **Official Government Portal Redirection (`/courses`, `/opportunities/[id]`, `/centres`)**: Click **Visit Official Portal ↗** to navigate safely (`rel="noopener noreferrer"`) to Skill India Digital Hub (`https://www.skillindiadigital.gov.in/`), KaushalVerse NQR (`https://kaushalverse.ncvet.gov.in/homepage/repository`), or NSDC (`https://nsdcindia.org/`).
10. **Career Roadmap (`/roadmap`)**: Generate a personalized multi-stage roadmap and toggle stage/task completion.
11. **AI Career Assistant (`/assistant`)**: Ask *"Which skills am I missing for my selected occupation?"* and inspect grounded answers with source references.
12. **Progress Tracking & Reassessment (`/progress`, `/progress/skills`, `/progress/courses`, `/projects`)**: Log a practiced skill, project, or course progress, then run **Reassess Skill Gap** to compare previous vs. current scores.
13. **Admin Management (`/admin`)**: As an `admin` user, inspect live platform counts, manage students/skills/courses/centres/knowledge base, and configure verified official portal URLs.
