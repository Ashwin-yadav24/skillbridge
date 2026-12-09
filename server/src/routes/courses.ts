import { Router } from "express";
import {
  getCourses,
  getCourseSectors,
  getCourseSkillsList,
  getCourseById,
  getCourseCentres,
  getOfficialPortals,
} from "../controllers/courseController";

const router = Router();

router.get("/portals", getOfficialPortals);
router.get("/sectors", getCourseSectors);
router.get("/skills", getCourseSkillsList);
router.get("/search", getCourses);
router.get("/", getCourses);
router.get("/:id/centres", getCourseCentres);
router.get("/:id", getCourseById);

export default router;
