import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/clerkAuth";
import { arcjetProtect } from "../middleware/arcjet";
import {
  postAssistantChat,
  listConversations,
  getConversationById,
  renameConversation,
  deleteConversation,
} from "../controllers/assistantController";

const router = Router();

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development",
  message: { success: false, message: "Too many assistant messages. Please wait." },
});

router.use(requireAuth);

router.post("/chat", arcjetProtect("rag-chat"), chatLimiter, postAssistantChat);
router.get("/conversations", listConversations);
router.get("/conversations/:id", getConversationById);
router.patch("/conversations/:id", renameConversation);
router.delete("/conversations/:id", deleteConversation);

export default router;
