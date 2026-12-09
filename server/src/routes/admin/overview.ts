import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import { getAdminOverview } from "../../controllers/adminManagementController";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/", getAdminOverview);

export default router;
