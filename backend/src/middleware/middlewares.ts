import { Request, Response, NextFunction } from "express";
import redisClient from "../config/redis";

export const createRateLimiter = (keyPrefix: string, maxAttempts: number, windowSeconds: number, errorMessage?: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const ip = req.ip;
            const key = `reate_limit:${keyPrefix}:${ip}`;
            const attempts = await redisClient.get(key);
            const count = attempts ? parseInt(attempts, 10) : 0;

            if (count >= maxAttempts) {
                res.status(429).json({
                    error: errorMessage || "Too many requests. Please try again later.",
                });
                return;
            }

            await redisClient.incr(key);
            if (count === 0) {
                await redisClient.expire(key, windowSeconds);
            }

            next();
        } catch (err) {
            res.status(500).json({
                error: "Internal server error",
            });
        }
    };
};

export const pinRateLimiter = createRateLimiter("confirm_pin", 5, 60);
export const createPinRateLimiter = createRateLimiter("create_pin", 10, 60);
export const listReservationsRateLimiter = createRateLimiter("list_reservations", 10, 60);
