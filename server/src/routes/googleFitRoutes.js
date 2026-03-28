import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  connectGoogleFit,
  googleFitCallback,
  syncGoogleFit
} from "../controllers/googleFitController.js";

const router = express.Router();

router.get("/connect", authMiddleware, connectGoogleFit);
router.get("/callback", googleFitCallback); // Usually we pass state in callback, or we can use cookies. Since Strava used state=userId, we can do the same.

router.get("/sync", authMiddleware, syncGoogleFit);

export default router;
