import { Router } from "express";
import { requireAuth } from "../../middleware/clerkAuth";
import { requireRole } from "../../middleware/roleAuth";
import {
  knowledgeUpload,
  adminIngestKnowledge,
  adminListKnowledge,
  adminGetKnowledgeById,
  adminDeleteKnowledge,
  adminReindexKnowledge,
} from "../../controllers/adminKnowledgeController";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.post("/ingest", knowledgeUpload.single("file"), adminIngestKnowledge);
router.get("/", adminListKnowledge);
router.get("/:id", adminGetKnowledgeById);
router.delete("/:id", adminDeleteKnowledge);
router.post("/:id/reindex", adminReindexKnowledge);

export default router;
