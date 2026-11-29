import { NextFunction, Request, Response } from "express";
import { BookingsService } from "./bookings.service";
import {
    BookingQuerySchema,
    CancelBooking,
    CreateBooking,
    ProcessRefund,
    RefundQuerySchema,
    RescheduleBooking,
    SubmitRefundAccount,
} from "../schemas/bookings.schema";
import { asyncHandler } from "../utils/asyncHandler";
import { sendSuccess } from "../utils/response";

export class BookingsController {
    constructor(private service: BookingsService) {}

    public findAll = asyncHandler(async (req: Request, res: Response) => {
        const query = req.query as unknown as BookingQuerySchema;
        const result = await this.service.findAllBookings(query, req.user!);
        sendSuccess(res, result.data, "Bookings retrieved", 200, result.meta);
    });

    public findOne = asyncHandler(async (req: Request, res: Response) => {
        const { bookingId } = req.params;
        const data = await this.service.findBookingById(bookingId, req.user!);
        sendSuccess(res, data, "Booking details retrieved");
    });

    public create = asyncHandler(async (req: Request, res: Response) => {
        const bookingData: CreateBooking = req.body;
        const user = req.user!;
        const data = await this.service.createBooking(bookingData, user);
        sendSuccess(res, data, "Booking created, awaiting payment.", 201);
    });

    public confirmBooking = asyncHandler(
        async (req: Request, res: Response) => {
            const { bookingId } = req.params;
            const data = await this.service.confirmBooking(bookingId);
            sendSuccess(res, data, "Booking confirmed.");
        }
    );

    public cancelBooking = asyncHandler(async (req: Request, res: Response) => {
        const { bookingId } = req.params;
        const body: CancelBooking = req.body || {};
        const data = await this.service.cancelBooking(
            bookingId,
            req.user!,
            body
        );
        sendSuccess(res, data, "Pemesanan berhasil dibatalkan.");
    });

    public submitRefundAccount = asyncHandler(
        async (req: Request, res: Response) => {
            const { bookingId } = req.params;
            const body: SubmitRefundAccount = req.body;
            const data = await this.service.submitRefundAccount(
                bookingId,
                body,
                req.user!
            );
            sendSuccess(
                res,
                data,
                "Data rekening tujuan refund berhasil disimpan."
            );
        }
    );

    public findAllRefunds = asyncHandler(
        async (req: Request, res: Response) => {
            const query = req.query as unknown as RefundQuerySchema;
            const result = await this.service.findAllRefunds(query);
            sendSuccess(
                res,
                result.data,
                "Refund requests retrieved",
                200,
                result.meta
            );
        }
    );

    public processRefund = asyncHandler(async (req: Request, res: Response) => {
        const { refundId } = req.params;
        const body: ProcessRefund = req.body;
        const data = await this.service.processRefund(
            refundId,
            body,
            req.user!
        );
        sendSuccess(res, data, "Refund berhasil ditandai selesai.");
    });

    public requestReschedule = asyncHandler(
        async (req: Request, res: Response) => {
            const { bookingId } = req.params;
            const body: RescheduleBooking = req.body;
            const data = await this.service.requestReschedule(
                bookingId,
                body,
                req.user!
            );
            sendSuccess(
                res,
                data,
                "Pengajuan perubahan jadwal berhasil dikirim.",
                201
            );
        }
    );

    public cancelRescheduleRequest = asyncHandler(
        async (req: Request, res: Response) => {
            const { bookingId, requestId } = req.params;
            const data = await this.service.cancelRescheduleRequest(
                bookingId,
                requestId,
                req.user!
            );
            sendSuccess(
                res,
                data,
                "Pengajuan perubahan jadwal berhasil dibatalkan."
            );
        }
    );
}
