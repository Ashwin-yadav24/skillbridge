import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import { importUpload } from "../../controllers/adminOccupationController";
import {
  adminListCentres,
  adminCreateCentre,
  adminUpdateCentre,
  adminDeactivateCentre,
  adminImportCentres,
} from "../../controllers/adminCourseCentreController";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.post("/import", importUpload.single("file"), adminImportCentres);
router.get("/", adminListCentres);
router.post("/", adminCreateCentre);
router.patch("/:id", adminUpdateCentre);
router.delete("/:id", adminDeactivateCentre);

export default router;
