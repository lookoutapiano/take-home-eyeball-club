import pool from "../config/database";
import { Reservation, CreateReservationDTO, ReservationStatus, ReservationCamelCase } from "../types";
import { PinService } from "./PinService";

export class ReservationService {
    private static mapRowToReservation(row: ReservationCamelCase): Reservation {
        return {
            id: row.id,
            firstName: row.first_name,
            lastName: row.last_name,
            phone: row.phone,
            reservationTime: row.reservation_time,
            pin: row.pin,
            status: row.status as ReservationStatus,
            confirmedAt: row.confirmed_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    }

    public static async createReservation(data: CreateReservationDTO): Promise<Reservation> {
        const pin = await PinService.generateUniquePin();
        const reservationTime = new Date(data.reservationTime);

        const result = await pool.query(
            `INSERT INTO reservations (first_name, last_name, phone, reservation_time, pin)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [data.firstName, data.lastName, data.phone, reservationTime, pin],
        );

        return this.mapRowToReservation(result.rows[0]);
    }

    public static async getList(): Promise<Reservation[]> {
        const result = await pool.query(`SELECT * FROM reservations ORDER BY reservation_time ASC`);
        return result.rows.map((row) => this.mapRowToReservation(row));
    }

    public static async getByPin(pin: string): Promise<Reservation | null> {
        const result = await pool.query(`SELECT * FROM reservations WHERE pin = $1`, [pin]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.mapRowToReservation(result.rows[0]);
    }

    public static async confirmReservation(pin: string): Promise<Reservation | null> {
        const result = await pool.query(
            `UPDATE reservations
             SET status = $1, confirmed_at = NOW(), updated_at = NOW()
             WHERE pin = $2
             RETURNING *`,
            [ReservationStatus.CONFIRMED, pin],
        );

        if (result.rows.length === 0) {
            return null;
        }

        return this.mapRowToReservation(result.rows[0]);
    }

    public static async expireReservation(pin: string): Promise<Reservation | null> {
        const result = await pool.query(
            `UPDATE reservations
             SET status = $1, updated_at = NOW()
             WHERE pin = $2 AND status = $3
             RETURNING *`,
            [ReservationStatus.EXPIRED, pin, ReservationStatus.PENDING],
        );

        if (result.rows.length === 0) {
            return null;
        }

        return this.mapRowToReservation(result.rows[0]);
    }
}
