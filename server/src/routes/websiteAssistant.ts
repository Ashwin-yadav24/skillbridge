import { Router, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { getAuth } from "@clerk/express";
import { z } from "zod";
import crypto from "crypto";
import { arcjetProtect } from "../middleware/arcjet";
import {
  answerWebsiteGuideQuestion,
  getWebsiteGuideStatus,
} from "../services/websiteGuideService";

const router = Router();

const guideLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test",
  message: {
    success: false,
    message: "Too many website guide requests. Please wait a moment and try again.",
  },
});

const ChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(1000, "Question must be 1000 characters or fewer."),
  currentPage: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .optional()
    .default("/"),
  conversationId: z
    .string()
    .trim()
    .max(100)
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      })
    )
    .max(8)
    .optional()
    .default([]),
});

function getOptionalUserId(req: Request): string | null {
  try {
    const auth = getAuth(req);
    return auth?.userId ?? null;
  } catch {
    return null;
  }
}

router.get("/status", (_req: Request, res: Response) => {
  const status = getWebsiteGuideStatus();
  res.json({
    success: true,
    data: status,
  });
});

router.post(
  "/chat",
  arcjetProtect("rag-chat"),
  guideLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ChatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        });
        return;
      }

      const { message, currentPage, conversationId, history } = parsed.data;
      const userId = getOptionalUserId(req);

      const result = await answerWebsiteGuideQuestion({
        message,
        currentPage,
        history,
        isAuthenticated: Boolean(userId),
      });

      res.json({
        success: true,
        data: {
          answer: result.answer,
          suggestedActions: result.suggestedActions,
          relatedPages: result.relatedPages,
          mode: result.mode,
          conversationId: conversationId || `guide-${crypto.randomUUID()}`,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
