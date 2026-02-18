// Server must be running on http://localhost:3001

import { Pool } from "pg";
import { createClient } from "redis";

const BASE_URL = "http://localhost:3001/api/v1/reservations";

describe("Reservation Flow - Integration Tests", () => {
    let dbPool: Pool;
    let redisClient: any;

    beforeAll(async () => {
        dbPool = new Pool({
            host: process.env.DB_HOST || "localhost",
            port: parseInt(process.env.DB_PORT || "5432"),
            database: process.env.DB_NAME || "police_reservations",
            user: process.env.DB_USER || "postgres",
            password: process.env.DB_PASSWORD || "postgres123",
        });

        redisClient = createClient({
            url: process.env.REDIS_URL || "redis://localhost:6379",
        });
        await redisClient.connect();
    });

    afterAll(async () => {
        await dbPool.end();
        await redisClient.quit();
    });

    beforeEach(async () => {
        // Clear only test data (marked with -test in firstName)
        await dbPool.query("DELETE FROM reservations WHERE first_name LIKE '%-test'");
        await redisClient.flushDb();
    });

    describe("POST /api/v1/reservations - Create Reservation", () => {
        it("should create a valid reservation", async () => {
            const reservationTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();

            const response = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                    lastName: "Doe",
                    phone: "555-1234",
                    reservationTime: reservationTime,
                }),
            });

            expect(response.status).toBe(201);
            const data = (await response.json()) as any;
            expect(data).toHaveProperty("reservation");
            expect(data).toHaveProperty("pinInfo");
            expect(data.reservation.id).toBeDefined();
            expect(data.reservation.firstName).toBe("John-test");
            expect(data.reservation.pin).toMatch(/^[A-Z0-9]{6}$/);
            expect(data.pinInfo.activationTime).toBeDefined();
            expect(data.pinInfo.expirationTime).toBeDefined();
        });

        it("should reject reservation with missing fields", async () => {
            const response = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                }),
            });

            expect(response.status).toBe(400);
        });

        it("should reject reservation with past date", async () => {
            const pastTime = new Date(Date.now() - 60 * 60 * 1000).toISOString();

            const response = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                    lastName: "Doe",
                    phone: "555-1234",
                    reservationTime: pastTime,
                }),
            });

            expect(response.status).toBe(400);
            const data = (await response.json()) as any;
            expect(data.message).toContain("future");
        });

        it("should reject name that is too short", async () => {
            const response = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "J",
                    lastName: "Doe",
                    phone: "555-1234",
                    reservationTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                }),
            });

            expect(response.status).toBe(400);
        });
    });

    describe("GET /api/v1/reservations - List Reservations", () => {
        it("should return reservations with masked data", async () => {
            // Create a reservation
            const createResponse = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                    lastName: "Doe",
                    phone: "555-123-4567",
                    reservationTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                }),
            });
            expect(createResponse.status).toBe(201);
            const createData = (await createResponse.json()) as any;
            const createdId = createData.reservation.id;

            // List reservations
            const listResponse = await fetch(BASE_URL);
            expect(listResponse.status).toBe(200);

            const data = (await listResponse.json()) as any;
            expect(data.reservations.length).toBeGreaterThanOrEqual(1);

            // Find our test reservation by ID
            const reservation = data.reservations.find((r: any) => r.id === createdId);
            expect(reservation).toBeDefined();
            expect(reservation.firstName).toBe("J."); // masked
            expect(reservation.phone).toMatch(/^\*+4567$/); // only last 4 digits
            expect(reservation).not.toHaveProperty("pin"); // PIN not exposed
        });

        it("should return reservations sorted by appointment time (oldest first)", async () => {
            // Use timestamp to make test data unique
            const uniqueId = Date.now();

            // Create first reservation - 2 hours from now
            await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "First-test",
                    lastName: `Sort${uniqueId}`,
                    phone: "555-0001",
                    reservationTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
                }),
            });

            await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1 second

            // Create second reservation - 1 hour from now (earlier appointment)
            await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "Second-test",
                    lastName: `Sort${uniqueId}`,
                    phone: "555-0002",
                    reservationTime: new Date(Date.now() + 1 * 60 * 60 * 1000).toISOString(),
                }),
            });

            const listResponse = await fetch(BASE_URL);
            const data = (await listResponse.json()) as any;

            // Filter to only test data with our unique ID
            const testReservations = data.reservations.filter((r: any) => r.lastName === `Sort${uniqueId}`);

            expect(testReservations.length).toBe(2);
            // Second-test has earlier appointment (1hr), should appear first
            expect(testReservations[0].firstName).toBe("S."); // Second (earlier appointment)
            expect(testReservations[1].firstName).toBe("F."); // First (later appointment)
        });
    });

    describe("POST /api/v1/reservations/confirm - PIN Confirmation", () => {
        it("should reject PIN that is too early", async () => {
            // Create reservation 30 minutes in the future
            const reservationTime = new Date(Date.now() + 30 * 60 * 1000);

            const createResponse = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                    lastName: "Doe",
                    phone: "555-1234",
                    reservationTime: reservationTime.toISOString(),
                }),
            });

            expect(createResponse.status).toBe(201);
            const createData = (await createResponse.json()) as any;
            const pin = createData.reservation.pin;

            // Try to confirm immediately (should be too early)
            const confirmResponse = await fetch(`${BASE_URL}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pin }),
            });

            expect(confirmResponse.status).toBe(400);
            const data = (await confirmResponse.json()) as any;
            expect(data.error).toContain("not active");
        });

        it("should successfully confirm PIN within activation window", async () => {
            // Create reservation 10 minutes in the future (within 15-min activation window)
            const reservationTime = new Date(Date.now() + 10 * 60 * 1000);

            const createResponse = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                    lastName: "Doe",
                    phone: "555-1234",
                    reservationTime: reservationTime.toISOString(),
                }),
            });

            const createData = (await createResponse.json()) as any;
            const pin = createData.reservation.pin;

            // Confirm PIN
            const confirmResponse = await fetch(`${BASE_URL}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pin }),
            });

            expect(confirmResponse.status).toBe(200);
            const data = (await confirmResponse.json()) as any;
            expect(data.message).toContain("confirmed");
        });

        it("should reject already confirmed PIN", async () => {
            const reservationTime = new Date(Date.now() + 10 * 60 * 1000);

            const createResponse = await fetch(BASE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName: "John-test",
                    lastName: "Doe",
                    phone: "555-1234",
                    reservationTime: reservationTime.toISOString(),
                }),
            });

            const createData = (await createResponse.json()) as any;
            const pin = createData.reservation.pin;

            // Confirm once
            await fetch(`${BASE_URL}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pin }),
            });

            // Try to confirm again
            const secondConfirmResponse = await fetch(`${BASE_URL}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pin }),
            });

            expect(secondConfirmResponse.status).toBe(400);
            const data = (await secondConfirmResponse.json()) as any;
            expect(data.message).toContain("already confirmed");
        });

        it("should reject invalid PIN", async () => {
            const confirmResponse = await fetch(`${BASE_URL}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pin: "FAKE99" }),
            });

            expect(confirmResponse.status).toBe(404);
        });
    });

    describe("Rate Limiting", () => {
        it("should rate limit PIN confirmation after 5 attempts", async () => {
            // Make 5 attempts with invalid PIN
            for (let i = 0; i < 5; i++) {
                await fetch(`${BASE_URL}/confirm`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ pin: "TEST12" }),
                });
            }

            // 6th attempt should be rate limited (limit is 5 per minute)
            const res6 = await fetch(`${BASE_URL}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pin: "TEST12" }),
            });
            expect(res6.status).toBe(429);
        });
    });
});
