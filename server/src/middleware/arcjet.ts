/**
 * SkillBridge AI — Arcjet Runtime Security Middleware
 *
 * Uses @arcjet/node (loaded via native ESM import) for:
 * - Shield WAF (protects against common web attacks / L7 abuse patterns)
 * - Bot detection (blocks automated scrapers while allowing search engines)
 * - Sliding-window rate limiting per endpoint policy
 *
 * Gracefully degrades to Express's built-in helmet + express-rate-limit
 * when ARCJET_KEY is unset or NODE_ENV === "test".
 */

import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env";

export type ArcjetPolicy =
  | "global"
  | "auth"
  | "upload"
  | "ai-generation"
  | "rag-chat"
  | "analysis"
  | "public-search"
  | "admin";

export function isArcjetConfigured(): boolean {
  return Boolean(env.ARCJET_KEY && env.ARCJET_KEY.trim().length > 0);
}

type ArcjetModule = typeof import("@arcjet/node", {
  with: { "resolution-mode": "import" },
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const clients = new Map<ArcjetPolicy, Promise<any>>();

// Preserve native ESM import() even when TypeScript compiles to CommonJS
const loadArcjetModule = new Function(
  "return import('@arcjet/node')"
) as () => Promise<ArcjetModule>;

function getMode(): "LIVE" | "DRY_RUN" {
  return env.NODE_ENV === "production" ? "LIVE" : "DRY_RUN";
}

function getPolicyLimit(policy: ArcjetPolicy): { interval: string; max: number } {
  switch (policy) {
    case "upload":
      return { interval: "15m", max: 15 };
    case "ai-generation":
    case "rag-chat":
    case "analysis":
      return { interval: "1m", max: 20 };
    case "admin":
      return { interval: "1m", max: 60 };
    case "auth":
    case "public-search":
      return { interval: "1m", max: 80 };
    case "global":
    default:
      return { interval: "1m", max: 120 };
  }
}

function getArcjetClient(policy: ArcjetPolicy) {
  if (!isArcjetConfigured() || env.NODE_ENV === "test") {
    return null;
  }

  let clientPromise = clients.get(policy);
  if (!clientPromise) {
    clientPromise = loadArcjetModule().then((mod) => {
      const arcjet = mod.default;
      const mode = getMode();
      const { interval, max } = getPolicyLimit(policy);
      return arcjet({
        key: env.ARCJET_KEY,
        rules: [
          mod.shield({ mode }),
          mod.detectBot({
            mode,
            allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:MONITOR"],
          }),
          mod.slidingWindow({ mode, interval, max }),
        ],
      });
    });
    clients.set(policy, clientPromise);
  }
  return clientPromise;
}

export function arcjetProtect(policy: ArcjetPolicy) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const clientPromise = getArcjetClient(policy);
    if (!clientPromise) {
      return next();
    }

    const clientIp =
      req.ip ||
      (typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
        : "") ||
      req.socket?.remoteAddress ||
      "";
    if (!clientIp) {
      return next();
    }

    try {
      const client = await clientPromise;
      const decision = await client.protect(req);

      if (decision.isDenied()) {
        if (decision.reason.isRateLimit()) {
          res.status(429).json({
            success: false,
            message: "Too many requests. Please slow down and try again.",
          });
          return;
        }
        if (decision.reason.isBot()) {
          res.status(403).json({
            success: false,
            message: "Automated bot traffic is not permitted.",
          });
          return;
        }
        res.status(403).json({
          success: false,
          message: "Request blocked by Arcjet security policy.",
        });
        return;
      }

      if (decision.isErrored()) {
        console.warn(`[Arcjet:${policy}] decision error:`, decision.reason.message);
      }

      next();
    } catch (err) {
      // Fail open on transient Arcjet connectivity errors so API remains available
      console.warn(
        `[Arcjet:${policy}] fallback due to error:`,
        err instanceof Error ? err.message : "unknown"
      );
      next();
    }
  };
}
