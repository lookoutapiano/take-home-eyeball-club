import axios from "axios";
import type { CreateReservationData, CreateReservationResponse, ReservationListResponse, ConfirmPinResponse } from "../types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api/v1/reservations";

export const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

export const reservationApi = {
    // Get all reservations
    getAll: async (): Promise<ReservationListResponse> => {
        const response = await api.get("/");
        return response.data;
    },

    // Create a new reservation
    create: async (data: CreateReservationData): Promise<CreateReservationResponse> => {
        const response = await api.post("/", data);
        return response.data;
    },

    // Confirm PIN
    confirmPin: async (pin: string): Promise<ConfirmPinResponse> => {
        const response = await api.post("/confirm", { pin });
        return response.data;
    },
};
