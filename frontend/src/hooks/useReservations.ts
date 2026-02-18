import { useQuery } from "@tanstack/react-query";
import { reservationApi } from "../services/api";

export function useReservations() {
    return useQuery({
        queryKey: ["reservations"],
        queryFn: reservationApi.getAll,
        refetchInterval: 30000, // Refetch every 30 seconds
        staleTime: 25000, // Data will get stale after 25 seconds
    });
}
