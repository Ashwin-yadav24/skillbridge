# SkillBridge AI — Production Launch Checklist

## Security & Authentication
- [x] `helmet()` security headers enabled
- [x] `X-Request-Id` correlation IDs attached to requests & error responses
- [x] CORS restricted to allowlisted `CLIENT_URL` & Vercel production origin
- [x] `app.set("trust proxy", 1)` enabled for Render reverse proxy rate limiting
- [x] NoSQL `$`/`.` operator sanitization (`sanitizeNoSqlInput`) active on `req.body` and `req.query`
- [x] Zod v4 request validation on all mutating endpoints
- [x] Production error handler hides stack traces (`NODE_ENV=production`)
- [x] Resume uploads restricted to 5 MB, `.pdf`/`.docx`, and magic-byte signature verified
- [x] Admin routes enforce Clerk auth + MongoDB-backed `role === "admin"` & `accountStatus === "active"`
- [ ] Switch Clerk keys from `pk_test_`/`sk_test_` to `pk_live_`/`sk_live_` on Vercel & Render
- [ ] Optional: Install `@arcjet/node` and set `ARCJET_KEY` for cloud WAF rules (plus CDN/WAF DDoS layer)

## Database & Data Integrity
- [x] `MONGODB_URI` connected to MongoDB Atlas
- [x] Duplicate schema index warnings avoided
- [ ] Verify Render outbound IP allowlisting in MongoDB Atlas Network Access
- [ ] Verify Atlas automated backup snapshots are enabled
- [ ] Provision first production administrator in MongoDB (`role: "admin"`)

## CI/CD & Builds
- [x] GitHub Actions CI workflow (`.github/workflows/ci.yml`) configured for `main` and PRs
- [x] `server/.env.example` and `client/.env.example` updated without secrets
- [x] Frontend TypeScript, ESLint, unit tests, and Next.js production build pass
- [x] Backend TypeScript build and all 12 test suites pass (`NODE_ENV=test`)
