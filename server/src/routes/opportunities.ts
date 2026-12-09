import { Router } from "express";
import { arcjetProtect } from "../middleware/arcjet";
import {
  listOpportunities,
  listOpenOpportunities,
  getOpportunityById,
} from "../controllers/opportunityController";

const router = Router();

router.get("/open", arcjetProtect("public-search"), listOpenOpportunities);
router.get("/search", arcjetProtect("public-search"), listOpportunities);
router.get("/", arcjetProtect("public-search"), listOpportunities);
router.get("/:id", getOpportunityById);

export default router;
