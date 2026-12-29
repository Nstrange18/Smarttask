import express from "express";
import Task from "../models/Tasks.js";
import { protect } from "../middleware/authMiddleware.js";
import { createTaskHandlers } from "../services/taskHandlers.js";

const router = express.Router();
const handlers = createTaskHandlers(Task);

router.post("/", protect, handlers.create);
router.get("/", protect, handlers.list);
router.put("/:id", protect, handlers.update);
router.delete("/:id", protect, handlers.remove);

export default router;
