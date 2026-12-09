/**
 * SkillBridge AI — Notification Service (Phase 10)
 *
 * Idempotent in-app notifications using unique `dedupeKey` per user.
 * Never sends emails or push notifications automatically.
 */

import { Notification, type NotificationType } from "../models/Notification";
import { CareerRoadmap } from "../models/CareerRoadmap";
import { CourseProgress } from "../models/CourseProgress";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CareerRecommendation } from "../models/CareerRecommendation";

export async function createNotificationIfNew(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  dedupeKey: string;
}): Promise<boolean> {
  try {
    const res = await Notification.updateOne(
      { userId: params.userId, dedupeKey: params.dedupeKey },
      {
        $setOnInsert: {
          userId: params.userId,
          type: params.type,
          title: params.title,
          message: params.message,
          link: params.link,
          dedupeKey: params.dedupeKey,
          isRead: false,
        },
      },
      { upsert: true }
    );
    return res.upsertedCount > 0;
  } catch {
    return false;
  }
}

/**
 * Inspect the student's active roadmap, in-progress courses, latest analysis,
 * and recommendations to generate non-duplicate in-app reminders.
 */
export async function syncUserNotifications(userId: string): Promise<void> {
  const [roadmap, inProgressCourses, latestAnalysis, latestRec] =
    await Promise.all([
      CareerRoadmap.findOne({ userId, status: "active" })
        .sort({ updatedAt: -1 })
        .lean(),
      CourseProgress.find({ userId, status: "in_progress" })
        .populate("courseId", "courseName")
        .limit(5)
        .lean(),
      SkillGapAnalysis.findOne({ userId }).sort({ analyzedAt: -1 }).lean(),
      CareerRecommendation.findOne({ userId }).sort({ generatedAt: -1 }).lean(),
    ]);

  if (roadmap) {
    const nextStage = (roadmap.stages ?? []).find(
      (s: { completionStatus: string }) => s.completionStatus !== "completed"
    );
    if (nextStage) {
      await createNotificationIfNew({
        userId,
        type: "roadmap_milestone",
        title: `Upcoming Roadmap Stage: ${nextStage.title}`,
        message: `Stage ${nextStage.stageNumber} for ${roadmap.occupationTitle} is ${nextStage.completionStatus.replace("_", " ")}.`,
        link: "/roadmap",
        dedupeKey: `roadmap:${roadmap._id}:stage:${nextStage._id}`,
      });

      const pendingTask = (nextStage.practicalTasks ?? []).find(
        (t: { completed: boolean }) => !t.completed
      );
      if (pendingTask) {
        await createNotificationIfNew({
          userId,
          type: "learning_task",
          title: "Pending Learning Task",
          message: `${pendingTask.title} (${roadmap.occupationTitle})`,
          link: "/roadmap",
          dedupeKey: `task:${roadmap._id}:${nextStage._id}:${pendingTask.title.slice(0, 40)}`,
        });
      }
    }
  }

  for (const cp of inProgressCourses) {
    const cName =
      (cp.courseId as unknown as { courseName?: string })?.courseName ??
      "your course";
    await createNotificationIfNew({
      userId,
      type: "course_reminder",
      title: `Continue ${cName}`,
      message: `You are at ${cp.progressPercentage}% progress. Update your progress or attach completion evidence when finished.`,
      link: "/progress/courses",
      dedupeKey: `course_in_progress:${cp._id}`,
    });
  }

  if (latestAnalysis) {
    await createNotificationIfNew({
      userId,
      type: "skill_gap_result",
      title: `Skill Gap Result: ${latestAnalysis.occupationSnapshot?.title ?? "Analysis"}`,
      message: `Current match score is ${latestAnalysis.overallMatchScore}% (${latestAnalysis.missingCount} missing competencies).`,
      link: "/progress",
      dedupeKey: `analysis:${latestAnalysis._id}`,
    });
  }

  if (latestRec && (latestRec.recommendedCourses?.length ?? 0) > 0) {
    await createNotificationIfNew({
      userId,
      type: "recommendation",
      title: `New Course Recommendations for ${latestRec.occupationTitle}`,
      message: `${latestRec.recommendedCourses.length} course(s) matched your skill gaps.`,
      link: "/courses",
      dedupeKey: `rec:${latestRec._id}`,
    });
  }
}
