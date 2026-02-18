import { Router } from "express";
import { ReservationController } from "../controllers/ReservationController";
import { readFileSync } from "fs";
import { join } from "path";
import { createPinRateLimiter, pinRateLimiter, listReservationsRateLimiter } from "../middleware/middlewares";

const router = Router();

const packageJson = JSON.parse(readFileSync(join(__dirname, "../../package.json"), "utf-8"));

// Health check
router.get("/health", (req, res) => {
    res.status(200).json({
        name: packageJson.name,
        version: packageJson.version,
        timestamp: new Date().toISOString(),
    });
});

router.post("/", createPinRateLimiter, ReservationController.create);
router.get("/", listReservationsRateLimiter, ReservationController.list);
router.post("/confirm", pinRateLimiter, ReservationController.confirmPin);

export default router;
