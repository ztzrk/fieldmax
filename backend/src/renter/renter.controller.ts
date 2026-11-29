import { Request, Response } from "express";
import { RenterService } from "./renter.service";
import { asyncHandler } from "../utils/asyncHandler";
import { sendSuccess, sendError } from "../utils/response";
import {
    RejectReschedule,
    RescheduleQuerySchema,
} from "../schemas/bookings.schema";

export class RenterController {
    constructor(private service: RenterService) {}

    public getMyVenues = asyncHandler(async (req: Request, res: Response) => {
        const renterId = req.user!.id;
        const data = await this.service.findMyVenues(renterId);
        sendSuccess(res, data, "Venues retrieved");
    });

    public getMyVenueById = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const venueId = req.params.id;
            const data = await this.service.findMyVenueById(renterId, venueId);
            if (!data) {
                return sendError(res, "Venue not found", "NOT_FOUND", 404);
            }
            sendSuccess(res, data, "Venue details retrieved");
        }
    );

    public getMyBookings = asyncHandler(async (req: Request, res: Response) => {
        const renterId = req.user!.id;
        const data = await this.service.findMyBookings(renterId);
        sendSuccess(res, data, "Bookings retrieved");
    });

    public getMyBookingById = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const bookingId = req.params.id;
            const data = await this.service.findMyBookingById(
                renterId,
                bookingId
            );
            if (!data) {
                return sendError(res, "Booking not found", "NOT_FOUND", 404);
            }
            sendSuccess(res, data, "Booking details retrieved");
        }
    );

    public confirmBooking = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const bookingId = req.params.id;
            const data = await this.service.confirmBooking(renterId, bookingId);
            sendSuccess(res, data, "Booking confirmed");
        }
    );

    public cancelBooking = asyncHandler(async (req: Request, res: Response) => {
        const renterId = req.user!.id;
        const bookingId = req.params.id;
        const { reason } = req.body as { reason?: string };
        const data = await this.service.cancelBooking(
            renterId,
            bookingId,
            reason,
            req.user!
        );
        sendSuccess(res, data, "Pemesanan berhasil dibatalkan.");
    });

    public completeBooking = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const bookingId = req.params.id;
            const data = await this.service.completeBooking(renterId, bookingId);
            sendSuccess(res, data, "Booking completed");
        }
    );

    public checkInBooking = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const { code } = req.body;
            const data = await this.service.checkInBooking(renterId, code);
            sendSuccess(res, data, "Check-in berhasil");
        }
    );

    public getMyFields = asyncHandler(async (req: Request, res: Response) => {
        const renterId = req.user!.id;
        const data = await this.service.findMyFields(renterId);
        sendSuccess(res, data, "Fields retrieved");
    });

    public getMyFieldById = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const fieldId = req.params.id;
            const data = await this.service.findMyFieldById(renterId, fieldId);
            if (!data) {
                return sendError(res, "Field not found", "NOT_FOUND", 404);
            }
            sendSuccess(res, data, "Field details retrieved");
        }
    );

    public countMyBookings = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const count = await this.service.countMyBookings(renterId);
            sendSuccess(res, { count }, "Booking count retrieved");
        }
    );

    public countMyFields = asyncHandler(async (req: Request, res: Response) => {
        const renterId = req.user!.id;
        const count = await this.service.countMyFields(renterId);
        sendSuccess(res, { count }, "Field count retrieved");
    });

    public countMyVenues = asyncHandler(async (req: Request, res: Response) => {
        const renterId = req.user!.id;
        const count = await this.service.countMyVenues(renterId);
        sendSuccess(res, { count }, "Venue count retrieved");
    });

    public getMyVenuesWithPagination = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const result = await this.service.findMyVenuesWithPagination(
                renterId,
                req.query
            );
            sendSuccess(res, result.data, "Venues retrieved", 200, result.meta);
        }
    );

    public getMyFieldsWithPagination = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const result = await this.service.findMyFieldsWithPagination(
                renterId,
                req.query
            );
            sendSuccess(res, result.data, "Fields retrieved", 200, result.meta);
        }
    );

    public getMyBookingsWithPagination = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const result = await this.service.findMyBookingsWithPagination(
                renterId,
                req.query
            );
            sendSuccess(
                res,
                result.data,
                "Bookings retrieved",
                200,
                result.meta
            );
        }
    );

    public getRevenueStats = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const { period, venueId } = req.query as {
                period?: "all" | "7d" | "30d" | "this_month" | "last_month";
                venueId?: string;
            };
            const data = await this.service.getRevenueStats(renterId, {
                period,
                venueId,
            });
            sendSuccess(res, data, "Revenue stats retrieved");
        }
    );

    public getPublicRenters = asyncHandler(
        async (req: Request, res: Response) => {
            const result = await this.service.getPublicRenters(req.query);
            sendSuccess(
                res,
                result.data,
                "Public renters retrieved",
                200,
                result.meta
            );
        }
    );

    public getPublicProfile = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.params.id;
            const data = await this.service.getPublicProfile(renterId);
            sendSuccess(res, data, "Public profile retrieved");
        }
    );

    public getRescheduleRequests = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const query = req.query as unknown as RescheduleQuerySchema;
            const result = await this.service.findRescheduleRequests(
                renterId,
                query
            );
            sendSuccess(
                res,
                result.data,
                "Reschedule requests retrieved",
                200,
                result.meta
            );
        }
    );

    public approveRescheduleRequest = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const requestId = req.params.id;
            const data = await this.service.approveRescheduleRequest(
                renterId,
                requestId
            );
            sendSuccess(
                res,
                data,
                "Pengajuan perubahan jadwal berhasil disetujui."
            );
        }
    );

    public rejectRescheduleRequest = asyncHandler(
        async (req: Request, res: Response) => {
            const renterId = req.user!.id;
            const requestId = req.params.id;
            const { rejectionReason }: RejectReschedule = req.body;
            const data = await this.service.rejectRescheduleRequest(
                renterId,
                requestId,
                rejectionReason
            );
            sendSuccess(
                res,
                data,
                "Pengajuan perubahan jadwal berhasil ditolak."
            );
        }
    );
}
