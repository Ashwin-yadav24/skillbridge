/**
 * SkillBridge AI — AI Career Assistant Controller (Phase 9)
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { ChatConversation } from "../models/ChatConversation";
import { AppError } from "../middleware/errorHandler";
import { answerCareerQuestion } from "../services/ragAssistantService";

const chatSchema = z.object({
  conversationId: z.string().trim().optional(),
  message: z.string().trim().min(1, "Message is required").max(2000),
});

const renameSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
});

const MAX_MESSAGES_PER_CONVERSATION = 60;

function getAuthenticatedUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const testId = (req as Request & { testUserId?: string }).testUserId;
    if (testId) return testId;
  }
  return getAuth(req)?.userId ?? null;
}

export async function postAssistantChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const { conversationId, message } = parsed.data;
    let convo;

    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return next(new AppError("Invalid conversation ID.", 400));
      }
      convo = await ChatConversation.findById(conversationId);
      if (!convo) return next(new AppError("Conversation not found.", 404));
      if (convo.userId !== userId) {
        return next(new AppError("Access denied.", 403));
      }
    } else {
      const autoTitle = message.slice(0, 60) + (message.length > 60 ? "…" : "");
      convo = await ChatConversation.create({
        userId,
        title: autoTitle,
        messages: [],
      });
    }

    const recentHistory = convo.messages
      .slice(-6)
      .map((m: { role: "user" | "assistant"; content: string }) => ({
        role: m.role,
        content: m.content,
      }));

    const reply = await answerCareerQuestion({
      userId,
      question: message,
      recentHistory,
    });

    convo.messages.push({
      role: "user",
      content: message,
      timestamp: new Date(),
      sourceReferences: [],
    });

    convo.messages.push({
      role: "assistant",
      content: reply.answer,
      timestamp: new Date(),
      sourceReferences: reply.sourceReferences,
      metadata: reply.metadata,
    });

    // Cap stored messages to prevent unbounded growth
    if (convo.messages.length > MAX_MESSAGES_PER_CONVERSATION) {
      convo.messages = convo.messages.slice(-MAX_MESSAGES_PER_CONVERSATION);
    }

    await convo.save();

    res.json({
      success: true,
      data: {
        conversationId: convo._id,
        title: convo.title,
        reply: convo.messages[convo.messages.length - 1],
        conversation: convo,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listConversations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const page = Math.max(1, parseInt((req.query.page as string) ?? "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) ?? "20", 10) || 20));

    const total = await ChatConversation.countDocuments({ userId });
    const conversations = await ChatConversation.find({ userId })
      .select("title createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: conversations,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getConversationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid conversation ID.", 400));
    }

    const convo = await ChatConversation.findById(id).lean();
    if (!convo) return next(new AppError("Conversation not found.", 404));
    if (convo.userId !== userId) return next(new AppError("Access denied.", 403));

    res.json({ success: true, data: convo });
  } catch (err) {
    next(err);
  }
}

export async function renameConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid conversation ID.", 400));
    }

    const parsed = renameSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const convo = await ChatConversation.findById(id);
    if (!convo) return next(new AppError("Conversation not found.", 404));
    if (convo.userId !== userId) return next(new AppError("Access denied.", 403));

    convo.title = parsed.data.title;
    await convo.save();

    res.json({ success: true, data: convo });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid conversation ID.", 400));
    }

    const convo = await ChatConversation.findById(id);
    if (!convo) return next(new AppError("Conversation not found.", 404));
    if (convo.userId !== userId) return next(new AppError("Access denied.", 403));

    await convo.deleteOne();
    res.json({ success: true, message: "Conversation deleted." });
  } catch (err) {
    next(err);
  }
}
