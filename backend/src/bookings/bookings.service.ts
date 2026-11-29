import prisma from "../db";
import {
    BookingQuerySchema,
    CreateBooking,
    RescheduleBooking,
} from "../schemas/bookings.schema";
import { Prisma, User } from "@prisma/client";
import { config } from "../config/env";
import {
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from "../utils/errors";
import {
    calculateSlotPricing,
    combineBookingDateAndTime,
    formatPrismaTimeHM,
    getMinutesFromTimeDate,
    MAX_RESCHEDULES_PER_BOOKING,
    MIN_RESCHEDULE_LEAD_HOURS,
    validateBookingSlot,
} from "../utils/bookingSchedule";
import { sendRescheduleRequestEmail } from "../lib/mailer";
import { logger } from "../utils/logger";

export class BookingsService {
    private snap: any;

    constructor(snap: any) {
        this.snap = snap;
    }

    private buildOrderBy(
        sortBy?: string,
        sortOrder?: "asc" | "desc"
    ): Prisma.BookingOrderByWithRelationInput {
        if (!sortBy || !sortOrder) {
            return { createdAt: "desc" };
        }
        if (sortBy === "user") {
            return { user: { fullName: sortOrder } };
        }
        if (sortBy === "field" || sortBy === "venue_field") {
            return { field: { venue: { name: sortOrder } } };
        }
        if (sortBy === "paymentStatus") {
            return { payment: { status: sortOrder } };
        }
        const allowedFields = [
            "id",
            "bookingDate",
            "status",
            "totalPrice",
            "createdAt",
        ];
        if (allowedFields.includes(sortBy)) {
            return { [sortBy]: sortOrder };
        }
        return { createdAt: "desc" };
    }

    public async findAllBookings(query: BookingQuerySchema, user: User) {
        const {
            page = 1,
            limit = 10,
            cursor,
            take,
            search,
            status,
            paymentStatus,
            sortBy,
            sortOrder,
        } = query;
        const pageNum = Number(page);
        const limitNum = Number(limit);
        const takeNum = take ? Number(take) : undefined;
        const skip = (pageNum - 1) * limitNum;

        const whereCondition: Prisma.BookingWhereInput = {
            ...(status?.length ? { status: { in: status } } : {}),
            ...(paymentStatus?.length
                ? { payment: { is: { status: { in: paymentStatus } } } }
                : {}),
            ...(search && {
                OR: [
                    { id: { contains: search, mode: "insensitive" } },
                    {
                        user: {
                            fullName: { contains: search, mode: "insensitive" },
                        },
                    },
                    {
                        user: {
                            email: { contains: search, mode: "insensitive" },
                        },
                    },
                    {
                        field: {
                            name: { contains: search, mode: "insensitive" },
                        },
                    },
                    {
                        field: {
                            venue: {
                                name: { contains: search, mode: "insensitive" },
                            },
                        },
                    },
                ],
            }),
        };

        // Role-based filtering
        if (user.role === "USER") {
            whereCondition.userId = user.id;
        } else if (user.role === "RENTER") {
            whereCondition.field = {
                venue: {
                    renterId: user.id,
                },
            };
        }
        // ADMIN sees all (no additional filter)

        const orderByCondition = this.buildOrderBy(sortBy, sortOrder);

        const paginationArgs: any = {
            take: takeNum ?? limitNum,
            where: whereCondition,
            orderBy: orderByCondition,
            include: {
                field: {
                    include: {
                        venue: true,
                    },
                },
                user: {
                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                        phoneNumber: true,
                        role: true,
                    },
                },
                review: true,
                payment: true,
                rescheduleRequests: {
                    orderBy: { createdAt: "desc" },
                },
            },
        };

        if (cursor) {
            paginationArgs.cursor = { id: cursor };
            paginationArgs.skip = 1; // Skip the cursor itself
        } else {
            paginationArgs.skip = Number(skip);
        }

        const [bookings, total] = await prisma.$transaction([
            prisma.booking.findMany(paginationArgs),
            prisma.booking.count({
                where: whereCondition,
            }),
        ]);

        const nextCursor =
            bookings.length > 0 ? bookings[bookings.length - 1].id : null;
        const totalPages = Math.ceil(total / (takeNum ?? limitNum));

        return {
            data: bookings,
            meta: {
                total,
                page: cursor ? undefined : pageNum,
                limit: takeNum ?? limitNum,
                totalPages,
                nextCursor, // For infinite scroll
            },
        };
    }

    public async findBookingById(bookingId: string, user?: User) {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: {
                field: {
                    include: {
                        venue: true,
                    },
                },
                user: {
                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                        phoneNumber: true,
                        role: true,
                    },
                },
                review: true,
                payment: true,
                rescheduleRequests: {
                    orderBy: { createdAt: "desc" },
                },
            },
        });

        if (!booking) {
            throw new NotFoundError("Booking not found");
        }

        if (user) {
            if (user.role === "USER" && booking.userId !== user.id) {
                throw new ForbiddenError(
                    "You do not have access to view this booking."
                );
            }
            if (
                user.role === "RENTER" &&
                booking.field.venue.renterId !== user.id
            ) {
                throw new ForbiddenError(
                    "You do not have access to view this booking."
                );
            }
        }

        // Auto-sync status from Midtrans if still pending (especially vital on localhost where webhooks cannot reach directly)
        if (
            booking.status === "PENDING" &&
            booking.payment?.status === "PENDING"
        ) {
            try {
                const statusResponse = await this.snap.transaction.status(
                    bookingId
                );
                if (statusResponse) {
                    const txStatus = statusResponse.transaction_status;
                    const fraudStatus = statusResponse.fraud_status;

                    if (
                        txStatus === "settlement" ||
                        (txStatus === "capture" && fraudStatus === "accept")
                    ) {
                        await this.updateStatus(bookingId, "CONFIRMED", "PAID");
                        booking.status = "CONFIRMED";
                        if (booking.payment) booking.payment.status = "PAID";
                    } else if (txStatus === "cancel" || txStatus === "deny") {
                        await this.updateStatus(bookingId, "CANCELLED", "FAILED");
                        booking.status = "CANCELLED";
                        if (booking.payment) booking.payment.status = "FAILED";
                    } else if (txStatus === "expire") {
                        await this.updateStatus(bookingId, "CANCELLED", "EXPIRED");
                        booking.status = "CANCELLED";
                        if (booking.payment) booking.payment.status = "EXPIRED";
                    }
                }
            } catch (error) {
                // Ignore if transaction is not yet found on Midtrans
            }
        }

        return booking;
    }

    public async createBooking(data: CreateBooking, user: User) {
        if (user.role !== "USER") {
            throw new ForbiddenError(
                "Pemesanan hanya dapat dilakukan oleh pengguna (User)."
            );
        }

        const field = await prisma.field.findUnique({
            where: { id: data.fieldId },
            include: { venue: true },
        });
        if (!field) throw new NotFoundError("Field not found");
        if (field.isClosed)
            throw new ValidationError("This field is currently closed.");
        if (field.status !== "APPROVED" || field.venue.status !== "APPROVED") {
            throw new ValidationError(
                "Cannot book an unapproved or inactive field/venue."
            );
        }

        const duration = data.duration || 1;
        const {
            bookingDate: targetBookingDate,
            startTime,
            endTime,
            startMinute,
            endMinute,
            dayOfWeek,
        } = await validateBookingSlot(
            field.id,
            field.venueId,
            data.bookingDate,
            data.startTime,
            duration
        );

        const { totalPrice, breakdown } = await calculateSlotPricing(
            field.id,
            field.pricePerHour,
            dayOfWeek,
            startMinute,
            duration
        );

        // 4. Create booking inside a lean, Serializable transaction to guarantee no double-booking
        let newBooking;
        try {
            newBooking = await prisma.$transaction(
                async (tx) => {
                    const activeBlock = await tx.fieldBlock.findFirst({
                        where: {
                            fieldId: data.fieldId,
                            blockDate: targetBookingDate,
                            OR: [
                                { isFullDay: true },
                                {
                                    startMinute: { lt: endMinute },
                                    endMinute: { gt: startMinute },
                                },
                            ],
                        },
                    });

                    if (activeBlock) {
                        throw new ConflictError(
                            "Lapangan sedang diblokir atau dalam pemeliharaan pada waktu yang dipilih."
                        );
                    }

                    // Overlap check inside transaction using minute bounds (safe for 24:00)
                    const overlappingBooking = await tx.booking.findFirst({
                        where: {
                            fieldId: data.fieldId,
                            bookingDate: targetBookingDate,
                            status: { in: ["CONFIRMED", "PENDING"] },
                            startMinute: { lt: endMinute },
                            endMinute: { gt: startMinute },
                        },
                    });

                    if (overlappingBooking) {
                        throw new ConflictError(
                            "This time slot (or part of it) is already booked."
                        );
                    }

                    return tx.booking.create({
                        data: {
                            userId: user.id,
                            fieldId: data.fieldId,
                            bookingDate: targetBookingDate,
                            startTime,
                            endTime,
                            startMinute,
                            endMinute,
                            totalPrice,
                            priceBreakdown:
                                breakdown as unknown as Prisma.InputJsonValue,
                            status: "PENDING",
                        },
                        include: {
                            field: {
                                include: {
                                    venue: true,
                                },
                            },
                        },
                    });
                },
                {
                    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                    maxWait: 5000,
                    timeout: 10000,
                }
            );
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2034"
            ) {
                throw new ConflictError(
                    "This time slot was just booked by another user. Please choose another time."
                );
            }
            throw error;
        }

        // 2. Call Midtrans Snap API OUTSIDE the database transaction
        // This prevents connection pool exhaustion when external network requests take time
        let transactionToken: string;
        try {
            const rawName = `${field.name} @ ${newBooking.field.venue.name}`;
            const safeName =
                rawName.length > 50 ? rawName.substring(0, 50) : rawName;
            const safePrice = Math.round(totalPrice);

            const transactionDetails = {
                transaction_details: {
                    order_id: newBooking.id,
                    gross_amount: safePrice,
                },
                customer_details: {
                    first_name: user.fullName,
                    email: user.email,
                },
                item_details: [
                    {
                        id: field.id,
                        price: safePrice,
                        quantity: 1,
                        name: safeName,
                    },
                ],
                callbacks: {
                    finish: `${config.FRONTEND_URL}/bookings`,
                    unfinish: `${config.FRONTEND_URL}/bookings`,
                    error: `${config.FRONTEND_URL}/bookings`,
                },
            };

            transactionToken = await this.snap.createTransactionToken(
                transactionDetails
            );
        } catch (error: any) {
            // If Midtrans call fails, cancel the pending booking so the slot is freed up immediately
            await prisma.booking.update({
                where: { id: newBooking.id },
                data: { status: "CANCELLED" },
            });
            throw new ValidationError(
                "Failed to generate payment gateway token. Please try again."
            );
        }

        // 3. Create Payment Record linked to the new booking
        await prisma.payment.create({
            data: {
                bookingId: newBooking.id,
                amount: totalPrice,
                status: "PENDING",
                snapToken: transactionToken,
            },
        });

        return { booking: newBooking, snapToken: transactionToken };
    }

    public async updateStatus(
        bookingId: string,
        status: "CONFIRMED" | "CANCELLED" | "PENDING" | "COMPLETED",
        paymentStatus?: "PENDING" | "PAID" | "EXPIRED" | "FAILED"
    ) {
        return prisma.$transaction(async (tx) => {
            const booking = await tx.booking.update({
                where: { id: bookingId },
                data: { status },
            });

            if (paymentStatus) {
                await tx.payment.update({
                    where: { bookingId },
                    data: { status: paymentStatus },
                });
            }

            return booking;
        });
    }

    public async confirmBooking(bookingId: string) {
        return this.updateStatus(bookingId, "CONFIRMED", "PAID");
    }

    public async cancelBooking(bookingId: string, user?: User) {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: {
                field: {
                    include: { venue: true },
                },
            },
        });

        if (!booking) {
            throw new NotFoundError("Booking not found");
        }

        if (user) {
            if (user.role === "USER" && booking.userId !== user.id) {
                throw new ForbiddenError(
                    "You do not have permission to cancel this booking."
                );
            }
            if (
                user.role === "RENTER" &&
                booking.field.venue.renterId !== user.id
            ) {
                throw new ForbiddenError(
                    "You do not have permission to cancel this booking."
                );
            }
        }

        return this.updateStatus(bookingId, "CANCELLED", "FAILED");
    }

    public async requestReschedule(
        bookingId: string,
        data: RescheduleBooking,
        user: User
    ) {
        if (user.role !== "USER") {
            throw new ForbiddenError(
                "Pengajuan perubahan jadwal hanya dapat dilakukan oleh pengguna."
            );
        }

        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: {
                field: {
                    include: {
                        venue: {
                            include: {
                                renter: {
                                    select: {
                                        id: true,
                                        fullName: true,
                                        email: true,
                                    },
                                },
                            },
                        },
                    },
                },
                user: {
                    select: {
                        id: true,
                        fullName: true,
                        email: true,
                    },
                },
                payment: true,
                rescheduleRequests: {
                    where: { status: "PENDING" },
                },
            },
        });

        if (!booking) {
            throw new NotFoundError("Pemesanan tidak ditemukan.");
        }

        if (booking.userId !== user.id) {
            throw new ForbiddenError(
                "Anda tidak memiliki akses untuk mengubah jadwal pemesanan ini."
            );
        }

        if (
            booking.status !== "CONFIRMED" ||
            booking.payment?.status !== "PAID"
        ) {
            throw new ValidationError(
                "Hanya pemesanan yang sudah terkonfirmasi dan lunas yang dapat diubah jadwalnya."
            );
        }

        if (booking.checkedInAt) {
            throw new ValidationError(
                "Tiket yang sudah check-in tidak dapat diubah jadwalnya."
            );
        }

        if (
            booking.field.isClosed ||
            booking.field.status !== "APPROVED" ||
            booking.field.venue.status !== "APPROVED"
        ) {
            throw new ValidationError(
                "Lapangan atau tempat olahraga saat ini sedang tidak tersedia."
            );
        }

        if (booking.rescheduleCount >= MAX_RESCHEDULES_PER_BOOKING) {
            throw new ValidationError(
                `Batas maksimal perubahan jadwal (${MAX_RESCHEDULES_PER_BOOKING} kali) untuk pemesanan ini telah tercapai.`
            );
        }

        if (booking.rescheduleRequests.length > 0) {
            throw new ConflictError(
                "Masih ada pengajuan perubahan jadwal yang menunggu persetujuan Mitra."
            );
        }

        const oldStartMinute =
            booking.endMinute > 0
                ? booking.startMinute
                : getMinutesFromTimeDate(booking.startTime, false);
        const oldEndMinute =
            booking.endMinute > 0
                ? booking.endMinute
                : getMinutesFromTimeDate(
                      booking.endTime,
                      true,
                      oldStartMinute
                  );

        const oldStartDateTime = combineBookingDateAndTime(
            booking.bookingDate,
            booking.startTime,
            oldStartMinute
        );
        const minLeadMs = MIN_RESCHEDULE_LEAD_HOURS * 60 * 60 * 1000;
        if (oldStartDateTime.getTime() - Date.now() < minLeadMs) {
            throw new ValidationError(
                `Perubahan jadwal hanya dapat diajukan paling lambat ${MIN_RESCHEDULE_LEAD_HOURS} jam sebelum waktu bermain.`
            );
        }

        const durationHours = Math.round((oldEndMinute - oldStartMinute) / 60);

        const {
            bookingDate: newBookingDate,
            startTime: newStartTime,
            endTime: newEndTime,
            startMinute: newStartMinute,
            endMinute: newEndMinute,
            dayOfWeek,
        } = await validateBookingSlot(
            booking.fieldId,
            booking.field.venueId,
            data.bookingDate,
            data.startTime,
            durationHours
        );

        const oldDateStr = booking.bookingDate.toISOString().split("T")[0];
        const newDateStr = newBookingDate.toISOString().split("T")[0];

        if (oldDateStr === newDateStr && oldStartMinute === newStartMinute) {
            throw new ValidationError(
                "Jadwal baru harus berbeda dengan jadwal saat ini."
            );
        }

        const { totalPrice: newTotalPrice, breakdown: newPriceBreakdown } =
            await calculateSlotPricing(
                booking.fieldId,
                booking.field.pricePerHour,
                dayOfWeek,
                newStartMinute,
                durationHours
            );

        if (newTotalPrice > booking.totalPrice) {
            throw new ValidationError(
                "Jadwal baru memiliki tarif lebih tinggi dibandingkan pembayaran awal. Silakan pilih slot dengan tarif setara atau lebih rendah."
            );
        }

        const activeBlock = await prisma.fieldBlock.findFirst({
            where: {
                fieldId: booking.fieldId,
                blockDate: newBookingDate,
                OR: [
                    { isFullDay: true },
                    {
                        startMinute: { lt: newEndMinute },
                        endMinute: { gt: newStartMinute },
                    },
                ],
            },
        });

        if (activeBlock) {
            throw new ConflictError(
                "Slot waktu yang dipilih sedang diblokir atau dalam pemeliharaan oleh Mitra."
            );
        }

        const overlappingBooking = await prisma.booking.findFirst({
            where: {
                id: { not: bookingId },
                fieldId: booking.fieldId,
                bookingDate: newBookingDate,
                status: { in: ["CONFIRMED", "PENDING"] },
                startMinute: { lt: newEndMinute },
                endMinute: { gt: newStartMinute },
            },
        });

        if (overlappingBooking) {
            throw new ConflictError(
                "Slot waktu yang dipilih sudah dipesan oleh pengguna lain."
            );
        }

        const request = await prisma.rescheduleRequest.create({
            data: {
                bookingId: booking.id,
                requestedById: user.id,
                oldBookingDate: booking.bookingDate,
                oldStartTime: booking.startTime,
                oldEndTime: booking.endTime,
                oldStartMinute,
                oldEndMinute,
                newBookingDate,
                newStartTime,
                newEndTime,
                newStartMinute,
                newEndMinute,
                newTotalPrice,
                newPriceBreakdown:
                    newPriceBreakdown as unknown as Prisma.InputJsonValue,
                reason: data.reason?.trim() || null,
                status: "PENDING",
            },
        });

        const renter = booking.field.venue.renter;
        if (renter?.email) {
            try {
                await sendRescheduleRequestEmail({
                    to: renter.email,
                    recipientName: renter.fullName,
                    customerName: booking.user.fullName,
                    venueName: booking.field.venue.name,
                    fieldName: booking.field.name,
                    bookingId: booking.id,
                    oldDate: oldDateStr,
                    oldTime: `${formatPrismaTimeHM(booking.startTime, oldStartMinute)} - ${formatPrismaTimeHM(booking.endTime, oldEndMinute)}`,
                    newDate: newDateStr,
                    newTime: `${formatPrismaTimeHM(newStartTime, newStartMinute)} - ${formatPrismaTimeHM(newEndTime, newEndMinute)}`,
                    reason: request.reason,
                });
            } catch (err) {
                logger.warn(
                    `[Reschedule] Failed to send request email to renter ${renter.email}: ${err}`
                );
            }
        }

        return request;
    }

    public async cancelRescheduleRequest(
        bookingId: string,
        requestId: string,
        user: User
    ) {
        const request = await prisma.rescheduleRequest.findFirst({
            where: { id: requestId, bookingId },
            include: { booking: true },
        });

        if (!request) {
            throw new NotFoundError(
                "Pengajuan perubahan jadwal tidak ditemukan."
            );
        }

        if (request.booking.userId !== user.id) {
            throw new ForbiddenError(
                "Anda tidak memiliki akses untuk membatalkan pengajuan ini."
            );
        }

        if (request.status !== "PENDING") {
            throw new ValidationError(
                "Hanya pengajuan yang berstatus menunggu yang dapat dibatalkan."
            );
        }

        return prisma.rescheduleRequest.update({
            where: { id: requestId },
            data: { status: "CANCELLED" },
        });
    }
}
