import { useMutation } from "@tanstack/react-query";
import { reservationApi } from "../services/api";
import type { CreateReservationData } from "../types";

export function useCreateReservation() {
    return useMutation({
        mutationFn: (data: CreateReservationData) => reservationApi.create(data),
    });
}
