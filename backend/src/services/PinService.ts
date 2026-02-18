import pool from "../config/database";
import { config } from "../config/constants";

export class PinService {
    private static generatePin(): string {
        const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890";
        let pin = "";

        for (let i = 0; i < 6; i++) {
            const randomIndex = Math.floor(Math.random() * characters.length);
            pin += characters[randomIndex];
        }

        return pin;
    }

    private static async isPinUnique(pin: string): Promise<boolean> {
        const result = await pool.query("SELECT COUNT(*) FROM reservations where pin = $1", [pin]);

        return parseInt(result.rows[0].count) === 0;
    }

    public static async generateUniquePin(): Promise<string> {
        let pin = this.generatePin();

        while (!(await this.isPinUnique(pin))) {
            pin = this.generatePin();
        }

        return pin;
    }

    public static calculateActivationTime(reservationTime: Date): Date {
        const activationTime = new Date(reservationTime);
        activationTime.setMinutes(activationTime.getMinutes() - config.pinActivationMinutes);
        return activationTime;
    }

    public static calculateExpirationTime(reservationTime: Date): Date {
        const activationTime = this.calculateActivationTime(reservationTime);
        const expirationTime = new Date(activationTime);
        expirationTime.setMinutes(expirationTime.getMinutes() + config.pinValidityMinutes);
        return expirationTime;
    }

    public static isPinActive(reservationTime: Date): boolean {
        const currentTime: Date = new Date();
        const activationTime = this.calculateActivationTime(reservationTime);
        const expirationTime = this.calculateExpirationTime(reservationTime);

        return currentTime >= activationTime && currentTime <= expirationTime;
    }

    public static isPinTooEarly(reservationTime: Date): boolean {
        const currentTime: Date = new Date();
        const activationTime = this.calculateActivationTime(reservationTime);
        return currentTime < activationTime;
    }

    public static isPinExpired(reservationTime: Date): boolean {
        const currentTime: Date = new Date();
        const expirationTime = this.calculateExpirationTime(reservationTime);
        return currentTime > expirationTime;
    }
}
