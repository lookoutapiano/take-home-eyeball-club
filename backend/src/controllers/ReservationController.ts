import { Request, Response } from "express";
import { ReservationService } from "../services/ReservationService";
import { PinService } from "../services/PinService";
import { QueueService } from "../services/QueueService";
import { CreateReservationDTO, ConfirmPinDTO, ReservationStatus } from "../types";
import { maskName, maskPhone } from "../utils/maskData";

export class ReservationController {
    static async create(req: Request, res: Response): Promise<void> {
        try {
            const data: CreateReservationDTO = req.body;

            // Validate input
            if (!data.firstName || !data.lastName || !data.phone || !data.reservationTime) {
                res.status(400).json({ message: "Missing required fields" });
                return;
            }

            //Validate names
            if (data.firstName.length < 2 || data.firstName.length > 100) {
                res.status(400).json({ message: "First name must be between 2 and 100 characters" });
                return;
            }
            if (data.lastName.length < 2 || data.lastName.length > 100) {
                res.status(400).json({ message: "Last name must be between 2 and 100 characters" });
                return;
            }

            // Validate phone
            const phoneRegex = /^[\d\-\+\(\)]+$/;
            if (!phoneRegex.test(data.phone) || data.phone.length < 7) {
                res.status(400).json({ message: "Invalid phone number" });
                return;
            }

            // Validate date
            const reservationTime = new Date(data.reservationTime);
            if (isNaN(reservationTime.getTime())) {
                res.status(400).json({ message: "Invalid date format" });
                return;
            }

            // Must be in future
            if (reservationTime <= new Date()) {
                res.status(400).json({ message: "Reservation must be in the future" });
                return;
            }

            // Not more than 1 year ahead
            const oneYearFromNow = new Date();
            oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
            if (reservationTime > oneYearFromNow) {
                res.status(400).json({ message: "Cannot book more than 1 year in advance" });
                return;
            }

            const reservation = await ReservationService.createReservation(data);

            res.status(201).json({
                message: "Reservation created successfully",
                reservation: {
                    id: reservation.id,
                    firstName: reservation.firstName,
                    lastName: reservation.lastName,
                    phone: reservation.phone,
                    reservationTime: reservation.reservationTime,
                    pin: reservation.pin,
                    status: reservation.status,
                },
                pinInfo: {
                    activationTime: PinService.calculateActivationTime(reservation.reservationTime),
                    expirationTime: PinService.calculateExpirationTime(reservation.reservationTime),
                },
            });
        } catch (error: any) {
            console.error("Error creating reservation:", error);
            res.status(500).json({ message: "Creation failed" });
        }
    }

    static async list(req: Request, res: Response): Promise<void> {
        try {
            const reservations = await ReservationService.getList();

            const sanizizedReservations = reservations.map((r) => ({
                id: r.id,
                firstName: maskName(r.firstName),
                lastName: r.lastName,
                phone: maskPhone(r.phone),
                reservationTime: r.reservationTime,
                status: r.status,
            }));

            res.status(200).json({
                count: reservations.length,
                reservations: sanizizedReservations,
            });
        } catch (error: any) {
            console.error("Error fetching reservations:", error);
            res.status(500).json({ error: "Failed to fetch reservations" });
        }
    }

    static async confirmPin(req: Request, res: Response): Promise<void> {
        try {
            const { pin }: ConfirmPinDTO = req.body;

            if (!pin) {
                res.status(400).json({ message: "PIN is required" });
                return;
            }

            if (pin.length !== 6 || !/^[A-Z0-9]+$/.test(pin)) {
                res.status(400).json({ message: "Invalid pin. Please try again." });
                return;
            }

            //get reservation by pin
            const reservation = await ReservationService.getByPin(pin);

            if (!reservation) {
                res.status(404).json({ message: "Invalid pin. Please try again." });
                return;
            }

            //check if confirmed
            if (reservation.status === ReservationStatus.CONFIRMED) {
                res.status(400).json({ message: "PIN already confirmed. Kindly proceed to reception" });
                return;
            }

            //check if expired
            if (reservation.status === ReservationStatus.EXPIRED) {
                res.status(400).json({ error: "PIN has expired. Kindly contact support for assistance." });
                return;
            }

            if (PinService.isPinTooEarly(reservation.reservationTime)) {
                const activationTime = PinService.calculateActivationTime(reservation.reservationTime);
                res.status(400).json({
                    error: "PIN is not active yet",
                    activationTime,
                });
                return;
            }

            //check if pin is active
            if (PinService.isPinActive(reservation.reservationTime)) {
                await QueueService.recordSubmission(reservation.id, pin);

                //confirm reservation
                const confirmedReservation = await ReservationService.confirmReservation(pin);

                res.status(200).json({
                    message: "PIN confirmed successfully!",
                });
                return;
            }

            //pin is expired, try to extend
            const expirationTime = PinService.calculateExpirationTime(reservation.reservationTime);
            const isExtendable = await QueueService.isPinForExtension(expirationTime, reservation.id);

            if (isExtendable.valid) {
                await QueueService.recordSubmission(reservation.id, pin);

                const confirmedReservation = await ReservationService.confirmReservation(pin);

                res.status(200).json({
                    message: "PIN confirmed!",
                    reservation: confirmedReservation,
                    extendedBy: `${isExtendable.extendedBy} minutes`,
                });
                return;
            }

            //PIN is expired even after extension attempt
            await ReservationService.expireReservation(pin);

            res.status(400).json({
                error: "PIN has expired!",
            });
        } catch (error: any) {
            console.error("Error with confirmation:", error);
            res.status(500).json({ error: "Confirmation failed" });
        }
    }
}
