import { useState } from "react";
import { useCreateReservation } from "@/hooks/useCreateReservation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@radix-ui/react-label";
import type { CreateReservationData, CreateReservationResponse } from "@/types";
import type { AxiosError } from "axios";
import { format } from "date-fns";

export default function ReservationForm() {
    const createReservation = useCreateReservation();
    const [successData, setSuccessData] = useState<CreateReservationResponse | null>(null);
    const [formData, setFormData] = useState<CreateReservationData>({
        firstName: "",
        lastName: "",
        phone: "",
        reservationTime: "",
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [showCopiedMessage, setShowCopiedMessage] = useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrors({});

        // Validation
        const newErrors: Record<string, string> = {};

        // First name validation
        if (!formData.firstName) {
            newErrors.firstName = "First name is required.";
        } else if (formData.firstName.length < 2) {
            newErrors.firstName = "First name must be at least 2 characters.";
        } else if (formData.firstName.length > 100) {
            newErrors.firstName = "First name must not exceed 100 characters.";
        }

        // Last name validation
        if (!formData.lastName) {
            newErrors.lastName = "Last name is required.";
        } else if (formData.lastName.length < 2) {
            newErrors.lastName = "Last name must be at least 2 characters.";
        } else if (formData.lastName.length > 100) {
            newErrors.lastName = "Last name must not exceed 100 characters.";
        }

        // Phone validation
        if (!formData.phone) {
            newErrors.phone = "Phone number is required.";
        } else {
            const phoneRegex = /^[\d\-\+\(\)]+$/;
            if (!phoneRegex.test(formData.phone)) {
                newErrors.phone = "Phone number can only contain digits and symbols: + - ( )";
            } else if (formData.phone.length < 7) {
                newErrors.phone = "Phone number must be at least 7 characters.";
            }
        }

        // Reservation time validation
        if (!formData.reservationTime) {
            newErrors.reservationTime = "Reservation time is required.";
        } else {
            const reservationDate = new Date(formData.reservationTime);
            const now = new Date();
            const oneYearFromNow = new Date();
            oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);

            if (reservationDate <= now) {
                newErrors.reservationTime = "Reservation time must be in the future.";
            } else if (reservationDate > oneYearFromNow) {
                newErrors.reservationTime = "Cannot book more than 1 year in advance.";
            }
        }

        // Check if there are any errors
        const hasErrors = newErrors.firstName || newErrors.lastName || newErrors.phone || newErrors.reservationTime;
        if (hasErrors) {
            setErrors(newErrors);
            return;
        }

        try {
            const result = await createReservation.mutateAsync(formData);
            setSuccessData(result);
            setFormData({
                firstName: "",
                lastName: "",
                phone: "",
                reservationTime: "",
            });
        } catch (err: unknown) {
            const axiosError = err as AxiosError<{ error?: string; message?: string }>;
            const errorMessage = axiosError.response?.data?.error || axiosError.response?.data?.message || axiosError.message || "An error occurred.";
            setErrors({ form: errorMessage });
        }
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setShowCopiedMessage(true);
        setTimeout(() => setShowCopiedMessage(false), 2000);
    };

    if (successData) {
        return (
            <div className="px-4 py-6">
                <div className="max-w-2xl mx-auto">
                    <Card>
                        <CardHeader className="flex flex-col items-center space-y-2">
                            <CardTitle className="text-green-600">Reservation Scheduled Successfully!</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 space-y-4">
                                <div className="flex flex-col items-center">
                                    <p className="text-sm text-gray-600 mb-1">This is your PIN! Keep it in a secure place.</p>
                                    <div className="flex items-center gap-2">
                                        <p className="text-4xl font-bold tracking-wider font-mono">{successData.reservation.pin}</p>
                                        <Button size="sm" variant="outline" onClick={() => copyToClipboard(successData.reservation.pin)}>
                                            Copy
                                        </Button>
                                        {showCopiedMessage && <span className="text-sm text-green-600">Copied!</span>}
                                    </div>
                                </div>

                                <div className="border-t border-blue-200 pt-4 space-y-2">
                                    <p className="text-sm">
                                        <span className="font-medium">Reservation Time:</span>{" "}
                                        {format(new Date(successData.reservation.reservationTime), "MMM dd, yyyy hh:mm a")}
                                    </p>
                                    <p className="text-sm">
                                        <span className="font-medium">PIN Activates:</span>{" "}
                                        {format(new Date(successData.pinInfo.activationTime), "MMM dd, yyyy hh:mm a")}
                                    </p>
                                    <p className="text-sm">
                                        <span className="font-medium">PIN Expires:</span>{" "}
                                        {format(new Date(successData.pinInfo.expirationTime), "MMM dd, yyyy hh:mm a")}
                                    </p>
                                </div>

                                <div className="bg-white rounded p-3 text-sm text-gray-700">
                                    <p className="font-medium mb-1">Important:</p>
                                    <ul className="list-disc list-inside space-y-1 text-xs">
                                        <li>Your PIN activates 15 minutes before your reservation</li>
                                        <li>Keep your PIN safe - you'll need it to confirm your arrival</li>
                                        <li>The PIN is valid for 15 minutes after activation</li>
                                    </ul>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="px-4 py-6 space-y-6">
            <div className="max-w-2xl">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Reservation</h1>
                    <p className="text-gray-600">PIN will activate 15 minutes before your reservation time</p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Reservation Details</CardTitle>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="firstName">First Name *</Label>
                                <Input
                                    id="firstName"
                                    value={formData.firstName}
                                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                                />
                                {errors.firstName && <p className="text-sm text-red-600">{errors.firstName}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="lastName">Last Name *</Label>
                                <Input
                                    id="lastName"
                                    value={formData.lastName}
                                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                                />
                                {errors.lastName && <p className="text-sm text-red-600">{errors.lastName}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="phone">Phone Number *</Label>
                                <Input
                                    id="phone"
                                    type="tel"
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    placeholder="555-1234 or +639212345678"
                                />
                                {errors.phone && <p className="text-sm text-red-600">{errors.phone}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="reservationTime">Reservation Time *</Label>
                                <Input
                                    id="reservationTime"
                                    type="datetime-local"
                                    value={formData.reservationTime}
                                    onChange={(e) => setFormData({ ...formData, reservationTime: e.target.value })}
                                />
                                {errors.reservationTime && <p className="text-sm text-red-600">{errors.reservationTime}</p>}
                            </div>

                            {errors.submit && (
                                <div className="p-3 rounded-md text-sm bg-red-50 text-red-800 border border-red-200">{errors.submit}</div>
                            )}

                            <Button type="submit" className="w-full" disabled={createReservation.isPending}>
                                {createReservation.isPending ? "Creating..." : "Create Reservation"}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
