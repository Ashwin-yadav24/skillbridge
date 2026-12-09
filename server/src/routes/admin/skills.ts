import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import {
  adminListSkills,
  adminCreateSkill,
  adminUpdateSkill,
  adminDeleteSkill,
} from "../../controllers/adminManagementController";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/", adminListSkills);
router.post("/", adminCreateSkill);
router.patch("/:id", adminUpdateSkill);
router.delete("/:id", adminDeleteSkill);

export default router;
