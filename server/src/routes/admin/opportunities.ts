import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import { arcjetProtect } from "../../middleware/arcjet";
import { importUpload } from "../../controllers/adminOccupationController";
import {
  adminCreateOpportunity,
  adminUpdateOpportunity,
  adminDeleteOpportunity,
  adminImportOpportunities,
} from "../../controllers/opportunityController";

const router = Router();
router.use(requireAuth, requireRole("admin"), arcjetProtect("admin"));

router.post("/import", importUpload.single("file"), adminImportOpportunities);
router.post("/", adminCreateOpportunity);
router.patch("/:id", adminUpdateOpportunity);
router.delete("/:id", adminDeleteOpportunity);

export default router;
