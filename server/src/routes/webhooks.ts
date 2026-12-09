/**
 * SkillBridge AI — Clerk Webhook Routes
 *
 * Receives `email.created` events from Clerk when custom email delivery
 * is enabled for password reset templates, verifies the Svix signature
 * against the raw body, deduplicates retries, and sends via Resend.
 */

import express, { Router, Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { arcjetProtect } from "../middleware/arcjet";
import { sendPasswordResetEmail } from "../services/emailService";
import { AppError } from "../middleware/errorHandler";

type SvixModule = typeof import("svix", {
  with: { "resolution-mode": "import" },
});
const loadSvix = new Function("return import('svix')") as () => Promise<SvixModule>;

const router = Router();

// Bounded idempotency cache for Svix delivery IDs / Clerk email IDs
const processedDeliveries = new Set<string>();
const MAX_DELIVERY_CACHE = 1000;

function recordDeliveryId(id: string): boolean {
  if (processedDeliveries.has(id)) return false;
  if (processedDeliveries.size >= MAX_DELIVERY_CACHE) {
    const oldest = processedDeliveries.values().next().value;
    if (oldest) processedDeliveries.delete(oldest);
  }
  processedDeliveries.add(id);
  return true;
}

export function resetWebhookDeduplicationForTest(): void {
  processedDeliveries.clear();
}

interface ClerkEmailCreatedEvent {
  type: string;
  data?: {
    id?: string;
    slug?: string;
    to_email_address?: string;
    delivered_by_clerk?: boolean;
    data?: {
      otp_code?: string;
      otp?: string;
      first_name?: string;
    };
  };
}

export async function handleClerkWebhook(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const signingSecret = env.CLERK_WEBHOOK_SIGNING_SECRET;
    if (!signingSecret) {
      return next(
        new AppError("Clerk webhook signing secret is not configured.", 500)
      );
    }

    const svixId = req.header("svix-id");
    const svixTimestamp = req.header("svix-timestamp");
    const svixSignature = req.header("svix-signature");

    if (!svixId || !svixTimestamp || !svixSignature) {
      return next(new AppError("Missing Svix verification headers.", 400));
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString("utf8")
      : typeof req.body === "string"
      ? req.body
      : "";

    if (!rawBody) {
      return next(new AppError("Empty webhook payload.", 400));
    }

    let evt: ClerkEmailCreatedEvent;
    try {
      const { Webhook } = await loadSvix();
      const wh = new Webhook(signingSecret);
      const verified = wh.verify(rawBody, {
        "svix-id": svixId,
        "svix-timestamp": svixTimestamp,
        "svix-signature": svixSignature,
      }) as unknown;
      evt = (
        verified && typeof verified === "object"
          ? verified
          : JSON.parse(rawBody)
      ) as ClerkEmailCreatedEvent;
    } catch {
      return next(new AppError("Invalid webhook signature.", 400));
    }

    if (evt.type === "email.created" && evt.data) {
      const { id, slug, to_email_address, delivered_by_clerk, data } = evt.data;
      const dedupeKey = id || svixId;

      if (!recordDeliveryId(dedupeKey)) {
        res.status(200).json({ success: true, duplicate: true });
        return;
      }

      const isResetTemplate =
        slug === "reset_password_code" || slug === "reset_password";

      if (isResetTemplate && !delivered_by_clerk && to_email_address) {
        const otpCode = data?.otp_code || data?.otp;
        if (otpCode) {
          const result = await sendPasswordResetEmail({
            to: to_email_address,
            code: otpCode,
            greetingName: data?.first_name,
          });
          res.status(200).json({ success: true, delivered: result.sent });
          return;
        }
      }
    }

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
}

router.post(
  "/clerk",
  arcjetProtect("auth"),
  express.raw({ type: "application/json", limit: "1mb" }),
  handleClerkWebhook
);

export default router;
