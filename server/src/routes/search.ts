import { Router } from "express";
import {
  searchAll,
  searchOccupationsSemantic,
  searchCoursesSemantic,
  searchSkillsSemantic,
} from "../controllers/searchController";

const router = Router();

router.get("/", searchAll);
router.get("/occupations", searchOccupationsSemantic);
router.get("/courses", searchCoursesSemantic);
router.get("/skills", searchSkillsSemantic);

export default router;
