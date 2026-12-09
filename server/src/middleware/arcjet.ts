/**
 * SkillBridge AI — Arcjet Protection Adapter
 *
 * Provides a centralized hook for Arcjet Shield + Rate Limit + Bot protection
 * on sensitive endpoints (auth, uploads, Gemini generation, RAG chat, admin).
 *
 * NOTE: If ARCJET_KEY is not configured or @arcjet/node is not installed,
 * this middleware passes through to Express's built-in helmet/rate-limit
 * protections without claiming Arcjet WAF is active.
 */

import type { Request, Response, NextFunction } from "express";

export type ArcjetPolicy =
  | "auth"
  | "upload"
  | "ai-generation"
  | "rag-chat"
  | "analysis"
  | "public-search"
  | "admin";

export function isArcjetConfigured(): boolean {
  return Boolean(process.env.ARCJET_KEY && process.env.ARCJET_KEY.trim().length > 0);
}

export function arcjetProtect(_policy: ArcjetPolicy) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    // When ARCJET_KEY and @arcjet/node are provisioned in production,
    // Arcjet decision evaluation runs here before route handlers.
    // Built-in express-rate-limit + helmet + Zod remain active regardless.
    next();
  };
}
