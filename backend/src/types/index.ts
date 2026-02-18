export interface Reservation {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    reservationTime: Date;
    pin: string;
    status: ReservationStatus;
    confirmedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface ReservationCamelCase {
    id: string;
    first_name: string;
    last_name: string;
    phone: string;
    reservation_time: Date;
    pin: string;
    status: ReservationStatus;
    confirmed_at: Date | null;
    created_at: Date;
    updated_at: Date;
}

export enum ReservationStatus {
    PENDING = "pending",
    CONFIRMED = "confirmed",
    EXPIRED = "expired",
    CANCELLED = "cancelled",
}

export interface CreateReservationDTO {
    firstName: string;
    lastName: string;
    phone: string;
    reservationTime: string;
}

export interface ConfirmPinDTO {
    pin: string;
}

export interface PinValidationResult {
    valid: boolean;
    message: string;
    reservation?: Reservation;
    extensionApplied?: boolean;
}

export interface QueueSubmission {
    reservationId: string;
    pin: string;
    timestamp: number;
}

export interface AppConfig {
    port: number;
    pinActivationMinutes: number;
    pinValidityMinutes: number;
    queueThresholdSeconds: number;
    queueExtensionMinutes: number;
    nodeEnv: string;
    databaseUrl: string;
    redisUrl: string;
}
