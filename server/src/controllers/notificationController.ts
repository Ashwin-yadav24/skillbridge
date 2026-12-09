/**
 * SkillBridge AI — In-App Notification Controller (Phase 10)
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { Notification } from "../models/Notification";
import { syncUserNotifications } from "../services/notificationService";
import { AppError } from "../middleware/errorHandler";

function getUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const t = (req as Request & { testUserId?: string }).testUserId;
    if (t) return t;
  }
  return getAuth(req)?.userId ?? null;
}

export async function listNotifications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    await syncUserNotifications(userId);

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, unreadCount, data: notifications });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid notification ID.", 400));
    }

    const notif = await Notification.findById(id);
    if (!notif) return next(new AppError("Notification not found.", 404));
    if (notif.userId !== userId) return next(new AppError("Access denied.", 403));

    notif.isRead = true;
    notif.readAt = new Date();
    await notif.save();

    res.json({ success: true, data: notif });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    await Notification.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.json({ success: true, message: "All notifications marked as read." });
  } catch (err) {
    next(err);
  }
}
