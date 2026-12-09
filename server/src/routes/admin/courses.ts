import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import { importUpload } from "../../controllers/adminOccupationController";
import {
  adminListCourses,
  adminCreateCourse,
  adminUpdateCourse,
  adminDeactivateCourse,
  adminMapCourseSkill,
  adminImportCourses,
  adminCourseImportHistory,
  adminUpdateCoursePortalLink,
} from "../../controllers/adminCourseCentreController";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/import-history", adminCourseImportHistory);
router.post("/import", importUpload.single("file"), adminImportCourses);
router.get("/", adminListCourses);
router.post("/", adminCreateCourse);
router.patch("/:id/portal", adminUpdateCoursePortalLink);
router.patch("/:id", adminUpdateCourse);
router.patch("/:id", adminUpdateCourse);
router.delete("/:id", adminDeactivateCourse);
router.post("/:id/skills", adminMapCourseSkill);

export default router;
