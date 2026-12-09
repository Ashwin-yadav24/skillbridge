# SkillBridge AI — Deployment Guide

## 1. Production Architecture
- **Frontend**: Next.js 16 App Router (`client/`) deployed on **Vercel**
- **Backend**: Node.js + Express 5 + TypeScript (`server/`) deployed on **Render**
- **Database**: **MongoDB Atlas**
- **Authentication**: **Clerk** (matching frontend & backend instance)
- **AI & Embeddings**: **Google Gemini API** (server-side only)
- **Security**: Helmet, CORS allowlist, `express-rate-limit`, Zod v4, NoSQL input sanitization, optional **Arcjet** (`ARCJET_KEY`)
- **CI/CD**: **GitHub Actions** (`.github/workflows/ci.yml`)

## 2. Vercel Deployment (Frontend)
1. Connect GitHub repository `Ashwin-yadav24/skillbridge` to Vercel.
2. Set **Root Directory** to `client`.
3. **Framework Preset**: Next.js (`npm run build`, output `.next`).
4. **Production Branch**: `main`.
5. Configure Environment Variables in Vercel (Production & Preview):
   - `NEXT_PUBLIC_API_URL` = `https://skillbridge-bqb1.onrender.com` (your Render backend URL)
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` = Clerk publishable key (`pk_live_...` for production)
   - `CLERK_SECRET_KEY` = Clerk secret key (`sk_live_...`, never prefixed with `NEXT_PUBLIC_`)
6. Trigger/verify deployment at `https://skillbridge-beige-five.vercel.app`.

## 3. Render Deployment (Backend)
1. Create a **Web Service** on Render connected to `Ashwin-yadav24/skillbridge`.
2. Set **Root Directory** to `server`.
3. **Build Command**: `npm ci && npm run build`
4. **Start Command**: `npm start` (`node dist/server.js`)
5. **Health Check Path**: `/api/health`
6. **Branch**: `main` (auto-deploy enabled).
7. Configure Environment Variables in Render:
   - `NODE_ENV=production`
   - `PORT=5001` (or Render-injected `PORT`)
   - `CLIENT_URL=https://skillbridge-beige-five.vercel.app`
   - `MONGODB_URI=<MongoDB Atlas SRV connection string>`
   - `CLERK_PUBLISHABLE_KEY=<pk_live_...>`
   - `CLERK_SECRET_KEY=<sk_live_...>`
   - `GEMINI_API_KEY=<server-side Gemini key>`
   - `ARCJET_KEY=<optional Arcjet key>`

## 4. MongoDB Atlas Production Setup
- **Database User**: Dedicated least-privilege `readWrite` user scoped to the SkillBridge database (not Atlas admin).
- **Network Access**: Allowlist Render's outbound static IPs (or VPC peering). Avoid leaving `0.0.0.0/0` open permanently without compensating controls (strong SCRAM-SHA-256 credentials, TLS enforcement, and regular credential rotation).
- **Backups**: Enable Atlas Continuous Cloud Backup / scheduled snapshots.
- **Indexes & Vector Search**: Mongoose creates standard indexes automatically. If Atlas Vector Search is desired for RAG, create an Atlas Vector Search index on `knowledgechunks.embedding`; otherwise SkillBridge AI automatically uses its keyword/text fallback.

## 5. Clerk Production Setup
1. Create/switch to a Clerk **Production** instance for your production domain.
2. Add `https://skillbridge-beige-five.vercel.app` to Allowed Origins / Domains.
3. Configure Sign-in (`/sign-in`), Sign-up (`/sign-up`), and post-login redirect (`/dashboard`).
4. Ensure `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` on Render match the same Clerk instance as Vercel.
5. **Provision First Admin**: Sign up via `/sign-up`, then update that user's `role` to `"admin"` in MongoDB Atlas (`db.users.updateOne({ email: "..." }, { $set: { role: "admin" } })`).

## 6. Private File Storage Note
Resumes are validated with Multer (`memoryStorage`, 5 MB limit, PDF/DOCX MIME + magic-byte checks) and processed in memory / private server storage. On ephemeral hosts like Render free/standard containers, local disk files under `private-uploads/` are wiped on redeploy/restart; for durable long-term file downloads across restarts, connect an external private object store (e.g., S3/R2 with pre-signed URLs).

## 7. Troubleshooting
- **HTTP 429 on Render**: Ensure `app.set("trust proxy", 1)` is deployed (included in `server/src/app.ts`) and `NODE_ENV=production`.
- **CORS Errors**: Verify `CLIENT_URL` in Render includes the exact Vercel production URL (`https://skillbridge-beige-five.vercel.app`).
- **`querySrv ECONNREFUSED` locally**: Switch local DNS to `8.8.8.8` / `1.1.1.1` if your local router blocks DNS SRV records.
