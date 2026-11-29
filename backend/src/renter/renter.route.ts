import { Router } from "express";
import { RenterController } from "./renter.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { renterOnlyMiddleware } from "../middleware/permission.middleware";
import { validateRequest } from "../middleware/validate.middleware";
import { paginationSchema } from "../schemas/pagination.schema";
import {
    rejectRescheduleSchema,
    renterCancelBookingSchema,
    rescheduleQuerySchema,
} from "../schemas/bookings.schema";
import { z } from "zod";

export class RenterRoute {
    public path = "/renter";
    public router = Router();

    constructor(private controller: RenterController) {
        this.initializeRoutes();
    }

    private initializeRoutes() {
        this.router.get(
            `${this.path}/public`,
            validateRequest(z.object({ query: paginationSchema })),
            this.controller.getPublicRenters
        );

        this.router.get(
            `${this.path}/public/:id`,
            this.controller.getPublicProfile
        );

        this.router.get(
            `${this.path}/revenue`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(
                z.object({
                    query: z.object({
                        period: z
                            .enum([
                                "all",
                                "7d",
                                "30d",
                                "this_month",
                                "last_month",
                            ])
                            .optional()
                            .default("this_month"),
                        venueId: z.string().optional(),
                    }),
                })
            ),
            this.controller.getRevenueStats
        );

        // Venues routes: static paths first
        this.router.get(
            `${this.path}/venues`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.getMyVenues
        );

        this.router.get(
            `${this.path}/venues/count`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.countMyVenues
        );

        this.router.get(
            `${this.path}/venues/pagination`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(z.object({ query: paginationSchema })),
            this.controller.getMyVenuesWithPagination
        );

        this.router.get(
            `${this.path}/venues/:id`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.getMyVenueById
        );

        // Bookings routes: static paths first
        this.router.get(
            `${this.path}/bookings`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.getMyBookings
        );

        this.router.get(
            `${this.path}/bookings/count`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.countMyBookings
        );

        this.router.get(
            `${this.path}/bookings/pagination`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(z.object({ query: paginationSchema })),
            this.controller.getMyBookingsWithPagination
        );

        this.router.post(
            `${this.path}/bookings/check-in`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(
                z.object({
                    body: z.object({
                        code: z.string().min(1, "Kode tiket wajib diisi"),
                    }),
                })
            ),
            this.controller.checkInBooking
        );

        this.router.get(
            `${this.path}/bookings/:id`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.getMyBookingById
        );

        this.router.put(
            `${this.path}/bookings/:id/confirm`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.confirmBooking
        );

        this.router.put(
            `${this.path}/bookings/:id/cancel`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(z.object({ body: renterCancelBookingSchema })),
            this.controller.cancelBooking
        );

        this.router.put(
            `${this.path}/bookings/:id/complete`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.completeBooking
        );

        // Reschedule requests routes
        this.router.get(
            `${this.path}/reschedules`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(z.object({ query: rescheduleQuerySchema })),
            this.controller.getRescheduleRequests
        );

        this.router.put(
            `${this.path}/reschedules/:id/approve`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.approveRescheduleRequest
        );

        this.router.put(
            `${this.path}/reschedules/:id/reject`,
            authMiddleware,
            renterOnlyMiddleware,
            validateRequest(z.object({ body: rejectRescheduleSchema })),
            this.controller.rejectRescheduleRequest
        );

        // Fields routes: static paths first
        this.router.get(
            `${this.path}/fields`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.getMyFields
        );

        this.router.get(
            `${this.path}/fields/count`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.countMyFields
        );

        this.router.get(
            `${this.path}/fields/:id`,
            authMiddleware,
            renterOnlyMiddleware,
            this.controller.getMyFieldById
        );
    }
}
