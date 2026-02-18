import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reservationApi } from "../services/api";

export function useConfirmPin() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (pin: string) => reservationApi.confirmPin(pin),
        onSuccess: () => {
            // Invalidate and refetch after confirming
            queryClient.invalidateQueries({ queryKey: ["reservations"] });
        },
    });
}
