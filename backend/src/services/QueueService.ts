import redisClient from "../config/redis";
import { config } from "../config/constants";
import { QueueSubmission } from "../types";

export class QueueService {
    private static QUEUE_KEY = "queue:submissions";
    private static EXTENSION_KEY_PREFIX = "pin:extension:";

    public static async recordSubmission(reservationId: string, pin: string): Promise<void> {
        const timestamp = Date.now();

        const submission: QueueSubmission = {
            reservationId,
            pin,
            timestamp,
        };

        await redisClient.zAdd(this.QUEUE_KEY, {
            score: timestamp,
            value: JSON.stringify(submission),
        });

        const validityMinutesAgo = timestamp - config.pinValidityMinutes * 60 * 1000;
        await redisClient.zRemRangeByScore(this.QUEUE_KEY, 0, validityMinutesAgo);
    }

    public static async getRecentSubmissions(byNumberOfMinutes: number): Promise<QueueSubmission[]> {
        const now = Date.now();
        const startTime = now - byNumberOfMinutes * 60 * 1000;

        const results = await redisClient.zRangeByScore(this.QUEUE_KEY, startTime, now);

        return results.map((json) => JSON.parse(json));
    }

    public static async getQueueSize(): Promise<number> {
        //submissions 5 mins ago
        const submissions = await this.getRecentSubmissions(5);

        if (submissions.length < 2) {
            return 0;
        }

        let queueSize = 1;
        const thresholdMilis = config.queueThresholdSeconds * 1000;

        for (let i = 0; i < submissions.length - 1; i++) {
            const timeSincePreviousSubmission = submissions[i + 1].timestamp - submissions[i].timestamp;

            if (timeSincePreviousSubmission <= thresholdMilis) {
                queueSize++;
            } else {
                queueSize = 1;
            }
        }
        return queueSize;
    }

    public static getExtensionMinutes(queueSize: number): number {
        if (queueSize < 2) {
            return 0;
        }

        // extend by X mins for each person
        return (queueSize - 2) * config.queueExtensionMinutes;
    }

    public static async extendValidity(reservationId: string): Promise<number> {
        const extensionKey = this.EXTENSION_KEY_PREFIX + reservationId;

        const cachedExtension = await redisClient.get(extensionKey);
        if (cachedExtension) {
            return parseInt(cachedExtension, 10);
        }

        const queueSize = await this.getQueueSize();
        const extensionMinutes = this.getExtensionMinutes(queueSize);

        if (extensionMinutes > 0) {
            await redisClient.setEx(extensionKey, 30 * 60, extensionMinutes.toString());
        }

        return extensionMinutes;
    }

    public static async isPinForExtension(originalExpirationTime: Date, reservationId: string): Promise<{ valid: boolean; extendedBy: number }> {
        const extensionMinutes = await this.extendValidity(reservationId);

        const currentTime = new Date();
        let extendedExpirationTime = new Date(originalExpirationTime);
        extendedExpirationTime.setMinutes(extendedExpirationTime.getMinutes() + extensionMinutes);

        return {
            valid: currentTime <= extendedExpirationTime,
            extendedBy: extensionMinutes,
        };
    }
}
