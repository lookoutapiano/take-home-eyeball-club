import { useState } from "react";
import { useReservations } from "../hooks/useReservations";
import { useConfirmPin } from "@/hooks/useConfirmPin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@radix-ui/react-label";
import { format } from "date-fns";
import type { AxiosError } from "axios";

export default function ReservationOverview() {
    const [pin, setPin] = useState("");
    const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

    const { data, isLoading, error } = useReservations();
    const confirmPinMutation = useConfirmPin();

    const handleConfirmPin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setMessage(null);

        if (!pin || pin.length !== 6) {
            setMessage({ type: "error", text: "Please enter a valid 6-character PIN." });
            return;
        }

        try {
            await confirmPinMutation.mutateAsync(pin);
            setMessage({ type: "success", text: "PIN confirmed successfully!" });
            setPin("");
        } catch (err: unknown) {
            const axiosError = err as AxiosError<{ error?: string; message?: string }>;
            const errorMessage = axiosError.response?.data?.error || axiosError.response?.data?.message || "Failed to confirm PIN. Please try again.";
            setMessage({ type: "error", text: errorMessage });
        }
    };

    return (
        <div className="px-4 py-6 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Police Reservation</h1>
                <p className="text-gray-600">Confirm your reservation here</p>
            </div>

            {/* PIN Confirmation Card */}
            <Card>
                <CardHeader>
                    <CardTitle>Confirm Your Reservation</CardTitle>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleConfirmPin} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="pin">Enter your 6-character PIN</Label>
                            <div className="flex gap-2">
                                <Input
                                    id="pin"
                                    type="text"
                                    placeholder="ABC123"
                                    value={pin}
                                    onChange={(e) => setPin(e.target.value.toUpperCase())}
                                    maxLength={6}
                                    className="flex-1"
                                />
                                <Button type="submit" disabled={confirmPinMutation.isPending}>
                                    {confirmPinMutation.isPending ? "Checking..." : "Confirm"}
                                </Button>
                            </div>
                            {message && (
                                <div
                                    className={`p-3 rounded-md text-sm ${message.type === "success" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}
                                >
                                    {message.text}
                                </div>
                            )}
                        </div>
                    </form>
                </CardContent>
            </Card>

            {/* Reservation List */}
            <Card>
                <CardHeader>
                    <CardTitle>All Reservations</CardTitle>
                </CardHeader>
                <CardContent>
                    {isLoading && <p className="text-center py-4">Loading reservations...</p>}
                    {error && <p className="text-center py-4 text-red-600">Failed to load reservations. Please try again later.</p>}
                    {data && data.reservations.length === 0 && <p className="text-center py-8 text-gray-500">No reservations found.</p>}

                    {data && data.reservations.length > 0 && (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="w-full">
                                    <tr className="border-b border-gray-200">
                                        <th className="text-left py-3 px-4 font-medium text-gray-700">Name</th>
                                        <th className="text-left py-3 px-4 font-medium text-gray-700">Phone</th>
                                        <th className="text-left py-3 px-4 font-medium text-gray-700">Reservation Time</th>
                                        <th className="text-left py-3 px-4 font-medium text-gray-700">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.reservations.map((reservation) => (
                                        <tr key={reservation.id} className="border-b border-gray-100 hover:bg-gray-50">
                                            <td className="py-3 px-4">
                                                {reservation.firstName} {reservation.lastName}
                                            </td>
                                            <td className="py-3 px-4 font-mono text-sm">{reservation.phone}</td>
                                            <td className="py-3 px-4">{format(new Date(reservation.reservationTime), "MMM dd, yyyy hh:mm a")}</td>
                                            <td className="py-3 px-4">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${reservation.status === "confirmed" ? "bg-green-100 text-green-800" : reservation.status === "pending" ? "bg-yellow-100 text-yellow-800" : "bg-gray-100 text-gray-800"}`}
                                                >
                                                    {reservation.status.toUpperCase()}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
