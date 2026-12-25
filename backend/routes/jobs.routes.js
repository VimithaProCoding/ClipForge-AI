import { Router } from "express";
import * as jobsController from "../controllers/jobs.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { uploadVideo } from "../middlewares/upload.middleware.js";
import { uploadLimiter } from "../middlewares/rateLimit.middleware.js";

const router = Router();

router.get("/", requireAuth, jobsController.listJobs);
router.post("/", requireAuth, uploadLimiter, uploadVideo, jobsController.createJob);
router.get("/:id", requireAuth, jobsController.getJob);
router.get("/:id/download", requireAuth, jobsController.downloadJob);

export default router;