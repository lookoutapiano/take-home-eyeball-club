import { QueueService } from "../../src/services/QueueService";

// Mock Redis client
jest.mock("../../src/config/redis", () => ({
    __esModule: true,
    default: {
        zAdd: jest.fn().mockResolvedValue(1),
        zRemRangeByScore: jest.fn().mockResolvedValue(1),
        zRangeByScore: jest.fn().mockResolvedValue([]),
        get: jest.fn().mockResolvedValue(null),
        setEx: jest.fn().mockResolvedValue("OK"),
    },
}));

import redisClient from "../../src/config/redis";

describe("QueueService", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("getQueueSize - Queue Detection Algorithm", () => {
        it("should return 0 when no submissions", async () => {
            (redisClient.zRangeByScore as jest.Mock).mockResolvedValue([]);

            const queueSize = await QueueService.getQueueSize();

            expect(queueSize).toBe(0);
        });

        it("should detect queue of 2 people (within 60s)", async () => {
            const submissions = [
                JSON.stringify({ reservationId: "1", pin: "PIN1", timestamp: 1000 }),
                JSON.stringify({ reservationId: "2", pin: "PIN2", timestamp: 31000 }), // 30s apart
            ];
            (redisClient.zRangeByScore as jest.Mock).mockResolvedValue(submissions);

            const queueSize = await QueueService.getQueueSize();

            expect(queueSize).toBe(2);
        });

        it("should detect queue of 5 people (all within 60s gaps)", async () => {
            const submissions = [
                JSON.stringify({ reservationId: "1", pin: "PIN1", timestamp: 0 }),
                JSON.stringify({ reservationId: "2", pin: "PIN2", timestamp: 30000 }),
                JSON.stringify({ reservationId: "3", pin: "PIN3", timestamp: 45000 }),
                JSON.stringify({ reservationId: "4", pin: "PIN4", timestamp: 90000 }),
                JSON.stringify({ reservationId: "5", pin: "PIN5", timestamp: 95000 }),
            ];
            (redisClient.zRangeByScore as jest.Mock).mockResolvedValue(submissions);

            const queueSize = await QueueService.getQueueSize();

            expect(queueSize).toBe(5);
        });
    });

    describe("getExtensionMinutes - Extension Calculation Formula", () => {
        it("should return 0 for queue size <= 2", () => {
            expect(QueueService.getExtensionMinutes(0)).toBe(0);
            expect(QueueService.getExtensionMinutes(1)).toBe(0);
            expect(QueueService.getExtensionMinutes(2)).toBe(0); // (2-2) * 3 = 0
        });

        it("should calculate extension: (queueSize - 2) × 3 minutes", () => {
            expect(QueueService.getExtensionMinutes(3)).toBe(3); // (3-2) * 3
            expect(QueueService.getExtensionMinutes(5)).toBe(9); // (5-2) * 3
        });
    });

    describe("recordSubmission", () => {
        it("should add submission to Redis sorted set with timestamp", async () => {
            await QueueService.recordSubmission("res-123", "ABC123");

            expect(redisClient.zAdd).toHaveBeenCalledWith(
                "queue:submissions",
                expect.objectContaining({
                    score: expect.any(Number),
                    value: expect.stringContaining("res-123"),
                }),
            );
        });

        it("should clean up old submissions", async () => {
            await QueueService.recordSubmission("res-123", "ABC123");

            expect(redisClient.zRemRangeByScore).toHaveBeenCalledWith("queue:submissions", 0, expect.any(Number));
        });
    });

    describe("extendValidity", () => {
        it("should return cached extension if exists", async () => {
            (redisClient.get as jest.Mock).mockResolvedValue("9");

            const extension = await QueueService.extendValidity("res-123");

            expect(extension).toBe(9);
            expect(redisClient.get).toHaveBeenCalledWith("pin:extension:res-123");
        });

        it("should calculate and cache extension if not cached", async () => {
            (redisClient.get as jest.Mock).mockResolvedValue(null);
            const submissions = [
                JSON.stringify({ reservationId: "1", pin: "ABC123", timestamp: 0 }),
                JSON.stringify({ reservationId: "2", pin: "DEF456", timestamp: 30000 }),
                JSON.stringify({ reservationId: "3", pin: "GHI789", timestamp: 45000 }),
            ];
            (redisClient.zRangeByScore as jest.Mock).mockResolvedValue(submissions);

            const extension = await QueueService.extendValidity("res-123");

            expect(extension).toBe(3); // Queue size 3 = (3-2)*3 = 3 minutes
            expect(redisClient.setEx).toHaveBeenCalledWith(
                "pin:extension:res-123",
                1800, // 30 minutes TTL
                "3",
            );
        });
    });
});
