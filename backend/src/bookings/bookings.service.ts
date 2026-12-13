import prisma from "../db";
import {
    BookingQuerySchema,
    CancelBooking,
    CreateBooking,
    ProcessRefund,
    RefundQuerySchema,
    RescheduleBooking,
    SubmitRefundAccount,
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
    DEFAULT_REFUND_DEADLINE_HOURS,
    formatPrismaTimeHM,
    getMinutesFromTimeDate,
    MAX_RESCHEDULES_PER_BOOKING,
    MIN_RESCHEDULE_LEAD_HOURS,
    resolveEffectiveRefundPolicy,
    validateBookingSlot,
} from "../utils/bookingSchedule";
import {
    sendBookingCancelledByRenterEmail,
    sendBookingCancelledByUserEmail,
    sendRefundProcessedEmail,
    sendRescheduleRequestEmail,
} from "../lib/mailer";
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
                refund: true,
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
                refund: true,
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

        const refundPolicy = resolveEffectiveRefundPolicy(field, field.venue);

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
                            isRefundableSnapshot: refundPolicy.isRefundable,
                            refundDeadlineHoursSnapshot:
                                refundPolicy.isRefundable
                                    ? refundPolicy.refundDeadlineHours
                                    : null,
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

    public async cancelBooking(
        bookingId: string,
        user?: User,
        payload?: CancelBooking
    ) {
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
                refund: true,
            },
        });

        if (!booking) {
            throw new NotFoundError("Pemesanan tidak ditemukan.");
        }

        if (user) {
            if (user.role === "USER" && booking.userId !== user.id) {
                throw new ForbiddenError(
                    "Anda tidak memiliki izin untuk membatalkan pemesanan ini."
                );
            }
            if (
                user.role === "RENTER" &&
                booking.field.venue.renterId !== user.id
            ) {
                throw new ForbiddenError(
                    "Anda tidak memiliki izin untuk membatalkan pemesanan ini."
                );
            }
        }

        if (booking.status === "CANCELLED") {
            throw new ValidationError("Pemesanan ini sudah dibatalkan.");
        }

        if (booking.status === "COMPLETED" || booking.status === "NO_SHOW") {
            throw new ValidationError(
                `Pemesanan berstatus ${booking.status} dan tidak dapat dibatalkan.`
            );
        }

        if (booking.checkedInAt) {
            throw new ValidationError(
                "Tiket yang sudah check-in tidak dapat dibatalkan."
            );
        }

        const now = new Date();

        // Case 1: Booking PENDING (unpaid)
        if (booking.status === "PENDING") {
            if (booking.payment?.status === "PENDING") {
                try {
                    const statusResp = await this.snap.transaction.status(
                        bookingId
                    );
                    const txStatus = statusResp?.transaction_status;
                    const fraudStatus = statusResp?.fraud_status;
                    if (
                        txStatus === "settlement" ||
                        (txStatus === "capture" && fraudStatus === "accept")
                    ) {
                        await this.updateStatus(bookingId, "CONFIRMED", "PAID");
                        throw new ConflictError(
                            "Pembayaran baru saja terkonfirmasi. Muat ulang halaman apabila Anda ingin mengajukan pembatalan dengan refund."
                        );
                    }
                } catch (err) {
                    if (err instanceof ConflictError) throw err;
                    // Ignore if transaction hasn't been created on Midtrans yet
                }

                try {
                    await this.snap.transaction.cancel(bookingId);
                } catch {
                    // Ignore if transaction doesn't exist on Midtrans yet
                }
            }

            return prisma.$transaction(async (tx) => {
                const updated = await tx.booking.update({
                    where: { id: bookingId },
                    data: {
                        status: "CANCELLED",
                        cancelledAt: now,
                        cancelledById: user?.id || null,
                        cancelledByRole: user?.role || null,
                        cancellationReason: payload?.reason?.trim() || null,
                    },
                    include: {
                        payment: true,
                        refund: true,
                    },
                });
                await tx.payment.updateMany({
                    where: { bookingId, status: "PENDING" },
                    data: { status: "EXPIRED" },
                });
                return updated;
            });
        }

        // Case 2: Booking CONFIRMED & PAID
        if (
            booking.status !== "CONFIRMED" ||
            booking.payment?.status !== "PAID"
        ) {
            throw new ValidationError(
                "Status pemesanan tidak valid untuk dibatalkan."
            );
        }

        const startMinute =
            booking.endMinute > 0
                ? booking.startMinute
                : getMinutesFromTimeDate(booking.startTime, false);
        const endMinute =
            booking.endMinute > 0
                ? booking.endMinute
                : getMinutesFromTimeDate(booking.endTime, true, startMinute);

        const startDateTime = combineBookingDateAndTime(
            booking.bookingDate,
            booking.startTime,
            startMinute
        );
        const endDateTime = combineBookingDateAndTime(
            booking.bookingDate,
            booking.endTime,
            endMinute
        );

        const trimmedReason = payload?.reason?.trim() || null;

        if (user?.role === "USER") {
            if (!booking.isRefundableSnapshot) {
                throw new ValidationError(
                    "Lapangan ini menerapkan kebijakan tidak dapat direfund (Non-Refundable). Pemesanan yang sudah lunas tidak dapat dibatalkan."
                );
            }

            const deadlineHours =
                booking.refundDeadlineHoursSnapshot ??
                DEFAULT_REFUND_DEADLINE_HOURS;
            const minLeadMs = deadlineHours * 60 * 60 * 1000;
            if (startDateTime.getTime() - now.getTime() < minLeadMs) {
                throw new ValidationError(
                    `Pembatalan pemesanan yang sudah lunas hanya dapat dilakukan paling lambat ${deadlineHours} jam sebelum jadwal bermain.`
                );
            }

            if (
                !payload?.bankName?.trim() ||
                !payload?.accountNumber?.trim() ||
                !payload?.accountHolderName?.trim()
            ) {
                throw new ValidationError(
                    "Nama bank/e-wallet, nomor rekening, dan nama pemilik rekening wajib diisi untuk proses refund."
                );
            }
        } else if (user?.role === "RENTER") {
            if (now >= endDateTime) {
                throw new ValidationError(
                    "Sesi bermain sudah berakhir dan tidak dapat dibatalkan."
                );
            }
            if (!trimmedReason || trimmedReason.length < 5) {
                throw new ValidationError(
                    "Alasan pembatalan wajib diisi minimal 5 karakter."
                );
            }
        }

        const cancelledBooking = await prisma.$transaction(async (tx) => {
            const updated = await tx.booking.update({
                where: { id: bookingId },
                data: {
                    status: "CANCELLED",
                    cancelledAt: now,
                    cancelledById: user?.id || null,
                    cancelledByRole: user?.role || null,
                    cancellationReason: trimmedReason,
                },
            });

            await tx.rescheduleRequest.updateMany({
                where: { bookingId, status: "PENDING" },
                data: { status: "CANCELLED" },
            });

            if (!booking.refund) {
                await tx.bookingRefund.create({
                    data: {
                        bookingId,
                        amount: booking.totalPrice,
                        status: "PENDING",
                        bankName: payload?.bankName?.trim() || null,
                        accountNumber: payload?.accountNumber?.trim() || null,
                        accountHolderName:
                            payload?.accountHolderName?.trim() || null,
                    },
                });
            }

            return tx.booking.findUnique({
                where: { id: bookingId },
                include: {
                    payment: true,
                    refund: true,
                    rescheduleRequests: { orderBy: { createdAt: "desc" } },
                },
            });
        });

        const dateStr = booking.bookingDate.toISOString().split("T")[0];
        const timeStr = `${formatPrismaTimeHM(booking.startTime, startMinute)} - ${formatPrismaTimeHM(booking.endTime, endMinute)}`;

        if (user?.role === "USER" && booking.field.venue.renter?.email) {
            try {
                await sendBookingCancelledByUserEmail({
                    to: booking.field.venue.renter.email,
                    recipientName: booking.field.venue.renter.fullName,
                    venueName: booking.field.venue.name,
                    fieldName: booking.field.name,
                    bookingId: booking.id,
                    bookingDate: dateStr,
                    bookingTime: timeStr,
                    reason: trimmedReason,
                    actorName: booking.user.fullName,
                });
            } catch (err) {
                logger.warn(
                    `[Cancel] Failed to send cancel email to renter: ${err}`
                );
            }
        } else if (user?.role === "RENTER" && booking.user?.email) {
            try {
                await sendBookingCancelledByRenterEmail({
                    to: booking.user.email,
                    recipientName: booking.user.fullName,
                    venueName: booking.field.venue.name,
                    fieldName: booking.field.name,
                    bookingId: booking.id,
                    bookingDate: dateStr,
                    bookingTime: timeStr,
                    reason: trimmedReason,
                    amount: booking.totalPrice,
                });
            } catch (err) {
                logger.warn(
                    `[Cancel] Failed to send cancel email to user: ${err}`
                );
            }
        }

        return cancelledBooking;
    }

    public async submitRefundAccount(
        bookingId: string,
        data: SubmitRefundAccount,
        user: User
    ) {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { refund: true },
        });

        if (!booking) {
            throw new NotFoundError("Pemesanan tidak ditemukan.");
        }

        if (booking.userId !== user.id) {
            throw new ForbiddenError(
                "Anda tidak memiliki akses ke pemesanan ini."
            );
        }

        if (booking.status !== "CANCELLED" || !booking.refund) {
            throw new ValidationError(
                "Pemesanan ini tidak memiliki pengajuan refund aktif."
            );
        }

        if (booking.refund.status !== "PENDING") {
            throw new ValidationError(
                "Refund sudah selesai diproses dan data rekening tidak dapat diubah."
            );
        }

        return prisma.bookingRefund.update({
            where: { id: booking.refund.id },
            data: {
                bankName: data.bankName.trim(),
                accountNumber: data.accountNumber.trim(),
                accountHolderName: data.accountHolderName.trim(),
            },
        });
    }

    public async findAllRefunds(query: RefundQuerySchema) {
        const pageNum = Number(query.page) || 1;
        const limitNum = Number(query.limit) || 10;
        const skip = (pageNum - 1) * limitNum;
        const search = query.search?.trim();

        const whereCondition: Prisma.BookingRefundWhereInput = {
            ...(query.status?.length ? { status: { in: query.status } } : {}),
            ...(search
                ? {
                      OR: [
                          {
                              bookingId: {
                                  contains: search,
                                  mode: "insensitive",
                              },
                          },
                          {
                              accountNumber: {
                                  contains: search,
                                  mode: "insensitive",
                              },
                          },
                          {
                              accountHolderName: {
                                  contains: search,
                                  mode: "insensitive",
                              },
                          },
                          {
                              booking: {
                                  user: {
                                      fullName: {
                                          contains: search,
                                          mode: "insensitive",
                                      },
                                  },
                              },
                          },
                          {
                              booking: {
                                  user: {
                                      email: {
                                          contains: search,
                                          mode: "insensitive",
                                      },
                                  },
                              },
                          },
                      ],
                  }
                : {}),
        };

        const [refunds, total] = await prisma.$transaction([
            prisma.bookingRefund.findMany({
                where: whereCondition,
                skip,
                take: limitNum,
                orderBy: [{ status: "asc" }, { createdAt: "desc" }],
                include: {
                    processedBy: {
                        select: { id: true, fullName: true },
                    },
                    booking: {
                        select: {
                            id: true,
                            bookingDate: true,
                            startTime: true,
                            endTime: true,
                            startMinute: true,
                            endMinute: true,
                            totalPrice: true,
                            cancelledAt: true,
                            cancelledByRole: true,
                            cancellationReason: true,
                            user: {
                                select: {
                                    id: true,
                                    fullName: true,
                                    email: true,
                                    phoneNumber: true,
                                },
                            },
                            field: {
                                select: {
                                    id: true,
                                    name: true,
                                    venue: {
                                        select: {
                                            id: true,
                                            name: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            }),
            prisma.bookingRefund.count({ where: whereCondition }),
        ]);

        return {
            data: refunds,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        };
    }

    public async processRefund(
        refundId: string,
        data: ProcessRefund,
        adminUser: User
    ) {
        const refund = await prisma.bookingRefund.findUnique({
            where: { id: refundId },
            include: {
                booking: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                fullName: true,
                                email: true,
                            },
                        },
                        field: {
                            include: {
                                venue: true,
                            },
                        },
                    },
                },
            },
        });

        if (!refund) {
            throw new NotFoundError("Data refund tidak ditemukan.");
        }

        if (refund.status !== "PENDING") {
            throw new ValidationError("Refund ini sudah diproses sebelumnya.");
        }

        if (
            !refund.bankName ||
            !refund.accountNumber ||
            !refund.accountHolderName
        ) {
            throw new ValidationError(
                "Pelanggan belum melengkapi data rekening / e-wallet tujuan refund."
            );
        }

        const updated = await prisma.bookingRefund.update({
            where: { id: refundId },
            data: {
                status: "PROCESSED",
                refundReference: data.refundReference.trim(),
                adminNote: data.adminNote?.trim() || null,
                processedById: adminUser.id,
                processedAt: new Date(),
            },
        });

        if (refund.booking.user?.email) {
            try {
                await sendRefundProcessedEmail({
                    to: refund.booking.user.email,
                    recipientName: refund.booking.user.fullName,
                    venueName: refund.booking.field.venue.name,
                    fieldName: refund.booking.field.name,
                    bookingId: refund.booking.id,
                    amount: refund.amount,
                    bankName: refund.bankName,
                    accountNumber: refund.accountNumber,
                    refundReference: updated.refundReference || "",
                    adminNote: updated.adminNote,
                });
            } catch (err) {
                logger.warn(
                    `[Refund] Failed to send processed email to user: ${err}`
                );
            }
        }

        return updated;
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
