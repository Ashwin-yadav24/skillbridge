import { Router } from "express";
import { requireAuth } from "../middleware/clerkAuth";
import {
  listProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
} from "../controllers/projectController";

const router = Router();
router.use(requireAuth);

router.get("/", listProjects);
router.post("/", createProject);
router.get("/:id", getProjectById);
router.patch("/:id", updateProject);
router.delete("/:id", deleteProject);

export default router;
