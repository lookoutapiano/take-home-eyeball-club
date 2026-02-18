export type ReservationStatus = "pending" | "confirmed" | "expired";

export interface Reservation {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    reservationTime: string;
    status: ReservationStatus;
}

export interface CreateReservationData {
    firstName: string;
    lastName: string;
    phone: string;
    reservationTime: string;
}

export interface CreateReservationResponse {
    message: string;
    reservation: {
        id: string;
        firstName: string;
        lastName: string;
        phone: string;
        reservationTime: string;
        pin: string;
        status: ReservationStatus;
    };
    pinInfo: {
        activationTime: string;
        expirationTime: string;
    };
}

export interface ReservationListResponse {
    reservations: Reservation[];
}

export interface ConfirmPinResponse {
    message: string;
}
