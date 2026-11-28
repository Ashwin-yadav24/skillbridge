import { Router } from "express";
import {
  getCentres,
  getNearbyCentres,
  getCentreById,
  getCentreCourses,
} from "../controllers/centreController";

const router = Router();

router.get("/nearby", getNearbyCentres);
router.get("/search", getCentres);
router.get("/", getCentres);
router.get("/:id/courses", getCentreCourses);
router.get("/:id", getCentreById);

export default router;
