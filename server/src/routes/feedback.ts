import { Router, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { getAuth } from "@clerk/express";
import { z } from "zod";
import { arcjetProtect } from "../middleware/arcjet";
import { requireAuth } from "../middleware/clerkAuth";
import { requireRole } from "../middleware/roleAuth";
import { Feedback } from "../models/Feedback";
import { sendFeedbackNotificationEmail } from "../services/emailService";

const router = Router();

const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: {
    success: false,
    message: "Too many feedback submissions. Please wait a few minutes before trying again.",
  },
});

const FeedbackSubmitSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 characters).")
    .max(100, "Name must be 100 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(200, "Email must be 200 characters or fewer."),
  category: z.enum([
    "General Feedback",
    "Bug Report",
    "Feature Request",
    "Career Guidance",
    "UI / UX",
  ]),
  rating: z
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5."),
  message: z
    .string()
    .trim()
    .min(10, "Please enter at least 10 characters in your feedback message.")
    .max(2000, "Feedback message must be 2000 characters or fewer."),
  // Honeypot anti-spam field — must remain empty
  website: z.string().max(0, "Invalid submission.").optional(),
});

function getOptionalUserId(req: Request): string | null {
  try {
    const auth = getAuth(req);
    return auth?.userId ?? null;
  } catch {
    return null;
  }
}

router.post(
  "/",
  arcjetProtect("rag-chat"),
  feedbackLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = FeedbackSubmitSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          message: parsed.error.issues[0]?.message ?? "Invalid feedback submission.",
        });
        return;
      }

      const { name, email, category, rating, message } = parsed.data;
      const userId = getOptionalUserId(req);
      const submittedAt = new Date();

      // Persist feedback in MongoDB BEFORE attempting email delivery
      const feedbackDoc = await Feedback.create({
        userId,
        name,
        email,
        category,
        rating,
        message,
        emailStatus: "pending",
        submittedAt,
      });

      try {
        const result = await sendFeedbackNotificationEmail({
          name,
          email,
          category,
          rating,
          message,
          submittedAt,
          userId,
        });

        if (!result.sent) {
          await Feedback.findByIdAndUpdate(feedbackDoc._id, {
            emailStatus: "failed",
            emailError: result.reason ?? "Email delivery is not configured.",
          });

          res.status(502).json({
            success: false,
            saved: true,
            message:
              "Your feedback was saved, but email notification could not be delivered right now.",
            data: {
              id: feedbackDoc._id,
              emailStatus: "failed",
            },
          });
          return;
        }

        await Feedback.findByIdAndUpdate(feedbackDoc._id, {
          emailStatus: "sent",
          resendMessageId: result.id,
        });

        res.status(201).json({
          success: true,
          message: "Thank you! Your feedback has been sent to our team.",
          data: {
            id: feedbackDoc._id,
            emailStatus: "sent",
          },
        });
      } catch (emailErr) {
        const errMsg =
          emailErr instanceof Error ? emailErr.message : "Unexpected email delivery error";

        await Feedback.findByIdAndUpdate(feedbackDoc._id, {
          emailStatus: "failed",
          emailError: errMsg.slice(0, 300),
        });

        res.status(502).json({
          success: false,
          saved: true,
          message:
            "Your feedback was saved, but email notification delivery failed. Please try again later.",
          data: {
            id: feedbackDoc._id,
            emailStatus: "failed",
          },
        });
      }
    } catch (err) {
      next(err);
    }
  }
);

// Admin-only endpoint to inspect stored feedback submissions
router.get(
  "/",
  requireAuth,
  requireRole("admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
      const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10) || 20));
      const skip = (page - 1) * limit;

      const [items, total] = await Promise.all([
        Feedback.find().sort({ submittedAt: -1 }).skip(skip).limit(limit).lean(),
        Feedback.countDocuments(),
      ]);

      res.json({
        success: true,
        data: items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
