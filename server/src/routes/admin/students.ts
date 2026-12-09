import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import {
  adminListStudents,
  adminUpdateStudentStatus,
} from "../../controllers/adminManagementController";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/", adminListStudents);
router.patch("/:id/status", adminUpdateStudentStatus);

export default router;
