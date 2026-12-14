import { Prisma, User } from "@prisma/client";
import prisma from "../db";
import { BookingsService } from "../bookings/bookings.service";
import { Pagination } from "../schemas/pagination.schema";
import { RescheduleQuerySchema } from "../schemas/bookings.schema";
import {
    ConflictError,
    NotFoundError,
    ValidationError,
} from "../utils/errors";
import {
    calculateSlotPricing,
    combineBookingDateAndTime,
    formatPrismaTimeHM,
    getMinutesFromTimeDate,
    MAX_RESCHEDULES_PER_BOOKING,
} from "../utils/bookingSchedule";
import {
    sendRescheduleApprovedEmail,
    sendRescheduleRejectedEmail,
} from "../lib/mailer";
import { logger } from "../utils/logger";

export class RenterService {
    constructor(private bookingsService?: BookingsService) {}

    public async findMyVenues(renterId: string) {
        return prisma.venue.findMany({
            where: { renterId },
            include: {
                photos: true,
                _count: {
                    select: { fields: true },
                },
            },
            orderBy: { createdAt: "desc" },
        });
    }

    public async findMyVenueById(renterId: string, venueId: string) {
        return prisma.venue.findFirst({
            where: { id: venueId, renterId },
            include: {
                photos: true,
                _count: {
                    select: { fields: true },
                },
            },
        });
    }

    public async findMyBookings(renterId: string) {
        return prisma.booking.findMany({
            where: {
                field: {
                    venue: {
                        renterId,
                    },
                },
            },
            include: {
                field: {
                    include: {
                        venue: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });
    }

    public async findMyBookingById(renterId: string, bookingId: string) {
        return prisma.booking.findFirst({
            where: {
                id: bookingId,
                field: {
                    venue: {
                        renterId,
                    },
                },
            },
            include: {
                field: {
                    include: {
                        venue: true,
                    },
                },
            },
        });
    }

    public async confirmBooking(renterId: string, bookingId: string) {
        const booking = await prisma.booking.findFirst({
            where: {
                id: bookingId,
                field: { venue: { renterId } },
            },
        });
        if (!booking) {
            throw new NotFoundError("Booking not found or not owned by you.");
        }

        return prisma.$transaction(async (tx) => {
            const updatedBooking = await tx.booking.update({
                where: { id: bookingId },
                data: { status: "CONFIRMED" },
            });
            await tx.payment.updateMany({
                where: { bookingId },
                data: { status: "PAID" },
            });
            return updatedBooking;
        });
    }

    public async cancelBooking(
        renterId: string,
        bookingId: string,
        reason?: string,
        user?: User
    ) {
        if (!this.bookingsService) {
            throw new ValidationError("BookingsService is not initialized.");
        }
        const actor =
            user || ({ id: renterId, role: "RENTER" } as unknown as User);
        return this.bookingsService.cancelBooking(bookingId, actor, { reason });
    }

    public async completeBooking(renterId: string, bookingId: string) {
        const booking = await prisma.booking.findFirst({
            where: {
                id: bookingId,
                field: { venue: { renterId } },
            },
        });
        if (!booking) {
            throw new NotFoundError("Booking not found or not owned by you.");
        }

        return prisma.booking.update({
            where: { id: bookingId },
            data: { status: "COMPLETED" },
        });
    }

    public async checkInBooking(renterId: string, rawCode: string) {
        const normalized = rawCode
            .trim()
            .replace(/^FIELDMAX:/i, "")
            .replace(/^#/, "")
            .toLowerCase();

        if (!normalized) {
            throw new ValidationError("Kode tiket tidak boleh kosong.");
        }

        const isUuid =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                normalized
            );

        const booking = isUuid
            ? await prisma.booking.findFirst({
                  where: {
                      id: normalized,
                      field: { venue: { renterId } },
                  },
                  include: {
                      user: {
                          select: { id: true, fullName: true, email: true },
                      },
                      field: { include: { venue: true } },
                      payment: true,
                  },
              })
            : await prisma.booking.findFirst({
                  where: {
                      id: { startsWith: normalized },
                      field: { venue: { renterId } },
                  },
                  include: {
                      user: {
                          select: { id: true, fullName: true, email: true },
                      },
                      field: { include: { venue: true } },
                      payment: true,
                  },
              });

        if (!booking) {
            throw new NotFoundError(
                "Tiket tidak ditemukan atau bukan milik tempat olahraga Anda."
            );
        }

        if (booking.status === "PENDING") {
            throw new ValidationError(
                "Tiket belum dibayar. Selesaikan pembayaran terlebih dahulu."
            );
        }

        if (booking.status === "CANCELLED" || booking.status === "NO_SHOW") {
            throw new ValidationError(
                `Tiket berstatus ${booking.status} dan tidak dapat check-in.`
            );
        }

        if (booking.checkedInAt) {
            throw new ValidationError("Tiket ini sudah melakukan check-in sebelumnya.");
        }

        const now = new Date();
        const startDateTime = combineBookingDateAndTime(
            booking.bookingDate,
            booking.startTime,
            booking.endMinute > 0 ? booking.startMinute : undefined
        );
        const endDateTime = combineBookingDateAndTime(
            booking.bookingDate,
            booking.endTime,
            booking.endMinute > 0 ? booking.endMinute : undefined
        );
        const earliestCheckIn = new Date(
            startDateTime.getTime() - 15 * 60 * 1000
        );

        if (now < earliestCheckIn) {
            const bookingDateStr = booking.bookingDate
                .toISOString()
                .split("T")[0];
            const openCheckInWib = new Date(
                earliestCheckIn.getTime() + 7 * 60 * 60 * 1000
            )
                .toISOString()
                .slice(11, 16);
            throw new ValidationError(
                `Check-in baru dapat dilakukan mulai 15 menit sebelum sesi dimulai (${bookingDateStr} pukul ${openCheckInWib}).`
            );
        }

        if (now > endDateTime) {
            throw new ValidationError(
                "Sesi bermain sudah berakhir, check-in tidak dapat dilakukan."
            );
        }

        return prisma.booking.update({
            where: { id: booking.id },
            data: { checkedInAt: new Date() },
            include: {
                user: { select: { id: true, fullName: true, email: true } },
                field: { include: { venue: true } },
                payment: true,
            },
        });
    }

    public async findMyFields(renterId: string) {
        return prisma.field.findMany({
            where: {
                venue: {
                    renterId,
                },
            },
            include: {
                venue: true,
                _count: {
                    select: { bookings: true },
                },
            },
            orderBy: { createdAt: "desc" },
        });
    }

    public async findMyFieldById(renterId: string, fieldId: string) {
        return prisma.field.findFirst({
            where: {
                id: fieldId,
                venue: {
                    renterId,
                },
            },
            include: {
                venue: true,
                _count: {
                    select: { bookings: true },
                },
            },
        });
    }

    public async countMyBookings(renterId: string) {
        return prisma.booking.count({
            where: {
                field: {
                    venue: {
                        renterId,
                    },
                },
            },
        });
    }

    public async countMyVenues(renterId: string) {
        return prisma.venue.count({
            where: { renterId },
        });
    }

    public async countMyFields(renterId: string) {
        return prisma.field.count({
            where: {
                venue: {
                    renterId,
                },
            },
        });
    }

    public async findMyVenuesWithPagination(
        renterId: string,
        query: Pagination
    ) {
        const { page = 1, limit = 10, search } = query;
        const skip = (page - 1) * limit;

        const whereCondition: Prisma.VenueWhereInput = search
            ? {
                  name: {
                      contains: search,
                      mode: "insensitive",
                  },
              }
            : {};

        const [venues, total] = await prisma.$transaction([
            prisma.venue.findMany({
                where: {
                    renterId,
                    AND: whereCondition,
                },
                include: {
                    renter: {
                        select: {
                            fullName: true,
                            email: true,
                        },
                    },
                    photos: true,
                    _count: {
                        select: { fields: true },
                    },
                },
                skip: skip,
                take: limit,
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            prisma.venue.count({
                where: {
                    renterId,
                    AND: whereCondition,
                },
            }),
        ]);

        const totalPages = Math.ceil(total / limit);

        return { data: venues, meta: { total, page, limit, totalPages } };
    }

    public async findMyBookingsWithPagination(
        renterId: string,
        query: Pagination
    ) {
        const { page = 1, limit = 10, search } = query;
        const skip = (page - 1) * limit;

        const whereCondition: Prisma.BookingWhereInput = {
            field: {
                venue: {
                    renterId,
                },
            },
            AND: search
                ? [
                      {
                          field: {
                              name: {
                                  contains: search,
                                  mode: "insensitive",
                              },
                          },
                      },
                  ]
                : [],
        };

        const [bookings, total] = await prisma.$transaction([
            prisma.booking.findMany({
                where: whereCondition,
                include: {
                    field: {
                        include: {
                            venue: true,
                        },
                    },
                },
                skip: skip,
                take: limit,
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            prisma.booking.count({ where: whereCondition }),
        ]);

        const totalPages = Math.ceil(total / limit);

        return { data: bookings, meta: { total, page, limit, totalPages } };
    }

    public async findMyFieldsWithPagination(
        renterId: string,
        query: Pagination
    ) {
        const { page = 1, limit = 10, search } = query;
        const skip = (page - 1) * limit;

        const whereCondition: Prisma.FieldWhereInput = {
            venue: {
                renterId,
            },
            AND: search
                ? [
                      {
                          name: {
                              contains: search,
                              mode: "insensitive",
                          },
                      },
                  ]
                : [],
        };

        const [fields, total] = await prisma.$transaction([
            prisma.field.findMany({
                where: whereCondition,
                include: {
                    venue: true,
                    _count: {
                        select: { bookings: true },
                    },
                },
                skip: skip,
                take: limit,
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            prisma.field.count({ where: whereCondition }),
        ]);

        const totalPages = Math.ceil(total / limit);

        return { data: fields, meta: { total, page, limit, totalPages } };
    }

    public async getRevenueStats(
        renterId: string,
        options?: {
            period?: "all" | "7d" | "30d" | "this_month" | "last_month";
            venueId?: string;
        }
    ) {
        const period = options?.period || "this_month";
        const scopedVenueId =
            options?.venueId && options.venueId !== "ALL"
                ? options.venueId
                : undefined;

        const wibOffsetMs = 7 * 60 * 60 * 1000;
        const wibNow = new Date(Date.now() + wibOffsetMs);
        const year = wibNow.getUTCFullYear();
        const month = wibNow.getUTCMonth();
        const day = wibNow.getUTCDate();

        const startOfThisMonth = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
        const startOfLastMonth = new Date(
            Date.UTC(year, month - 1, 1, 0, 0, 0, 0)
        );
        const endOfLastMonth = new Date(
            Date.UTC(year, month, 0, 23, 59, 59, 999)
        );

        let periodDateFilter: Prisma.DateTimeFilter<"Booking"> | undefined;
        if (period === "this_month") {
            periodDateFilter = { gte: startOfThisMonth };
        } else if (period === "last_month") {
            periodDateFilter = { gte: startOfLastMonth, lte: endOfLastMonth };
        } else if (period === "7d") {
            periodDateFilter = {
                gte: new Date(Date.UTC(year, month, day - 6, 0, 0, 0, 0)),
            };
        } else if (period === "30d") {
            periodDateFilter = {
                gte: new Date(Date.UTC(year, month, day - 29, 0, 0, 0, 0)),
            };
        }

        const venueWhere: Prisma.VenueWhereInput = scopedVenueId
            ? { id: scopedVenueId, renterId }
            : { renterId };

        const periodBookingWhere: Prisma.BookingWhereInput = {
            field: { venue: venueWhere },
            ...(periodDateFilter ? { bookingDate: periodDateFilter } : {}),
        };

        const [
            totalRevenueResult,
            monthlyRevenueResult,
            lastMonthRevenueResult,
            pendingRevenueResult,
            totalOrdersCount,
            venues,
            transactions,
        ] = await Promise.all([
            prisma.booking.aggregate({
                _sum: { totalPrice: true },
                _count: { id: true },
                where: {
                    ...periodBookingWhere,
                    status: { not: "CANCELLED" },
                    payment: { status: "PAID" },
                },
            }),
            prisma.booking.aggregate({
                _sum: { totalPrice: true },
                where: {
                    status: { not: "CANCELLED" },
                    payment: { status: "PAID" },
                    bookingDate: { gte: startOfThisMonth },
                    field: { venue: venueWhere },
                },
            }),
            prisma.booking.aggregate({
                _sum: { totalPrice: true },
                where: {
                    status: { not: "CANCELLED" },
                    payment: { status: "PAID" },
                    bookingDate: {
                        gte: startOfLastMonth,
                        lte: endOfLastMonth,
                    },
                    field: { venue: venueWhere },
                },
            }),
            prisma.booking.aggregate({
                _sum: { totalPrice: true },
                _count: { id: true },
                where: {
                    ...periodBookingWhere,
                    status: { not: "CANCELLED" },
                    OR: [
                        { payment: { is: { status: "PENDING" } } },
                        { payment: { is: null } },
                    ],
                },
            }),
            prisma.booking.count({
                where: periodBookingWhere,
            }),
            prisma.venue.findMany({
                where: { renterId },
                include: {
                    fields: {
                        include: {
                            bookings: {
                                where: {
                                    status: { not: "CANCELLED" },
                                    payment: { status: "PAID" },
                                    ...(periodDateFilter
                                        ? { bookingDate: periodDateFilter }
                                        : {}),
                                },
                                select: { totalPrice: true },
                            },
                        },
                    },
                },
            }),
            prisma.booking.findMany({
                where: periodBookingWhere,
                orderBy: [
                    { bookingDate: "desc" },
                    { startTime: "desc" },
                    { createdAt: "desc" },
                ],
                take: 500,
                include: {
                    user: {
                        select: {
                            fullName: true,
                            email: true,
                            phoneNumber: true,
                        },
                    },
                    payment: {
                        select: { status: true },
                    },
                    field: {
                        select: {
                            id: true,
                            name: true,
                            venue: { select: { id: true, name: true } },
                        },
                    },
                },
            }),
        ]);

        const allFieldIds = venues.flatMap((v) => v.fields.map((f) => f.id));
        const reviewStats = allFieldIds.length
            ? await prisma.review.groupBy({
                  by: ["fieldId"],
                  _avg: { rating: true },
                  _count: { rating: true },
                  where: { fieldId: { in: allFieldIds } },
              })
            : [];

        const reviewMap = new Map(
            reviewStats.map((r) => [
                r.fieldId,
                {
                    avg: r._avg.rating || 0,
                    count: r._count.rating || 0,
                },
            ])
        );

        const revenueByVenue = venues
            .map((venue) => {
                const bookingCount = venue.fields.reduce(
                    (acc, field) => acc + field.bookings.length,
                    0
                );
                const venueRevenue = venue.fields.reduce((acc, field) => {
                    const fieldRevenue = field.bookings.reduce(
                        (sum, booking) => sum + booking.totalPrice,
                        0
                    );
                    return acc + fieldRevenue;
                }, 0);

                return {
                    venueId: venue.id,
                    venueName: venue.name,
                    fieldCount: venue.fields.length,
                    bookingCount,
                    totalRevenue: venueRevenue,
                };
            })
            .sort((a, b) => b.totalRevenue - a.totalRevenue);

        const revenueByField = venues
            .flatMap((venue) =>
                venue.fields.map((field) => {
                    const rev = reviewMap.get(field.id);
                    return {
                        fieldId: field.id,
                        fieldName: field.name,
                        venueId: venue.id,
                        venueName: venue.name,
                        pricePerHour: field.pricePerHour,
                        isClosed: field.isClosed,
                        bookingCount: field.bookings.length,
                        averageRating: rev ? Number(rev.avg.toFixed(1)) : 0,
                        reviewCount: rev?.count ?? 0,
                        totalRevenue: field.bookings.reduce(
                            (sum, booking) => sum + booking.totalPrice,
                            0
                        ),
                    };
                })
            )
            .sort((a, b) => b.totalRevenue - a.totalRevenue);

        const totalRevenue = totalRevenueResult._sum.totalPrice || 0;
        const totalPaidBookings = totalRevenueResult._count.id || 0;
        const monthlyRevenue = monthlyRevenueResult._sum.totalPrice || 0;
        const lastMonthRevenue = lastMonthRevenueResult._sum.totalPrice || 0;
        const revenueDeltaPct =
            lastMonthRevenue > 0
                ? Number(
                      (
                          ((monthlyRevenue - lastMonthRevenue) /
                              lastMonthRevenue) *
                          100
                      ).toFixed(1)
                  )
                : null;
        const pendingRevenue = pendingRevenueResult._sum.totalPrice || 0;
        const pendingCount = pendingRevenueResult._count.id || 0;
        const paidRatePct =
            totalOrdersCount > 0
                ? Number(((totalPaidBookings / totalOrdersCount) * 100).toFixed(1))
                : 0;

        return {
            period,
            generatedAt: new Date().toISOString(),
            totalRevenue,
            monthlyRevenue,
            lastMonthRevenue,
            revenueDeltaPct,
            pendingRevenue,
            pendingCount,
            totalPaidBookings,
            totalOrdersCount,
            paidRatePct,
            averageOrderValue:
                totalPaidBookings > 0
                    ? Math.round(totalRevenue / totalPaidBookings)
                    : 0,
            venueOptions: venues.map((v) => ({
                venueId: v.id,
                venueName: v.name,
            })),
            revenueByVenue,
            revenueByField,
            transactions,
            totalTransactionsCount: totalOrdersCount,
        };
    }
    public async getPublicRenters(query: Partial<Pagination>) {
        const pageNum = Number(query.page) || 1;
        const limitNum = Number(query.limit) || 12;
        const skip = (pageNum - 1) * limitNum;
        const search = query.search?.trim();

        const whereCondition: Prisma.UserWhereInput = {
            role: "RENTER",
            isVerified: true,
            ...(search
                ? {
                      OR: [
                          {
                              fullName: {
                                  contains: search,
                                  mode: "insensitive",
                              },
                          },
                          {
                              profile: {
                                  companyName: {
                                      contains: search,
                                      mode: "insensitive",
                                  },
                              },
                          },
                      ],
                  }
                : {}),
        };

        const [renters, total] = await prisma.$transaction([
            prisma.user.findMany({
                where: whereCondition,
                skip,
                take: limitNum,
                orderBy: [{ createdAt: "desc" }, { id: "asc" }],
                select: {
                    id: true,
                    fullName: true,
                    createdAt: true,
                    profile: {
                        select: {
                            profilePictureUrl: true,
                            companyName: true,
                            companyDescription: true,
                            companyLogoUrl: true,
                            companyWebsite: true,
                        },
                    },
                    _count: {
                        select: {
                            venues: {
                                where: { status: "APPROVED" },
                            },
                        },
                    },
                },
            }),
            prisma.user.count({ where: whereCondition }),
        ]);

        return {
            data: renters,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        };
    }

    public async getPublicProfile(renterId: string) {
        const renter = await prisma.user.findUnique({
            where: { id: renterId, role: "RENTER" },
            select: {
                id: true,
                fullName: true,
                profile: true,
                createdAt: true,
            },
        });

        if (!renter) {
            throw new NotFoundError("Renter not found");
        }

        const venues = await prisma.venue.findMany({
            where: {
                renterId,
                status: "APPROVED",
            },
            include: {
                photos: true,
                _count: {
                    select: { fields: true },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        return {
            renter,
            venues,
        };
    }

    public async findRescheduleRequests(
        renterId: string,
        query: RescheduleQuerySchema
    ) {
        const pageNum = Number(query.page) || 1;
        const limitNum = Number(query.limit) || 10;
        const skip = (pageNum - 1) * limitNum;
        const search = query.search?.trim();

        const whereCondition: Prisma.RescheduleRequestWhereInput = {
            booking: {
                field: {
                    venue: {
                        renterId,
                    },
                },
            },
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
                          {
                              booking: {
                                  field: {
                                      name: {
                                          contains: search,
                                          mode: "insensitive",
                                      },
                                  },
                              },
                          },
                          {
                              booking: {
                                  field: {
                                      venue: {
                                          name: {
                                              contains: search,
                                              mode: "insensitive",
                                          },
                                      },
                                  },
                              },
                          },
                      ],
                  }
                : {}),
        };

        const [requests, total] = await prisma.$transaction([
            prisma.rescheduleRequest.findMany({
                where: whereCondition,
                skip,
                take: limitNum,
                orderBy: [{ createdAt: "desc" }],
                include: {
                    booking: {
                        select: {
                            id: true,
                            bookingDate: true,
                            startTime: true,
                            endTime: true,
                            status: true,
                            totalPrice: true,
                            rescheduleCount: true,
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
            prisma.rescheduleRequest.count({ where: whereCondition }),
        ]);

        return {
            data: requests,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            },
        };
    }

    public async approveRescheduleRequest(
        renterId: string,
        requestId: string
    ) {
        let result;
        try {
            result = await prisma.$transaction(
                async (tx) => {
                    const request = await tx.rescheduleRequest.findFirst({
                        where: {
                            id: requestId,
                            booking: {
                                field: {
                                    venue: { renterId },
                                },
                            },
                        },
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
                                    payment: true,
                                },
                            },
                        },
                    });

                    if (!request) {
                        throw new NotFoundError(
                            "Pengajuan perubahan jadwal tidak ditemukan atau bukan milik tempat olahraga Anda."
                        );
                    }

                    if (request.status !== "PENDING") {
                        throw new ValidationError(
                            "Pengajuan perubahan jadwal ini sudah diproses atau tidak lagi aktif."
                        );
                    }

                    const { booking } = request;
                    if (
                        booking.status !== "CONFIRMED" ||
                        booking.payment?.status !== "PAID" ||
                        booking.checkedInAt
                    ) {
                        throw new ValidationError(
                            "Pemesanan sudah tidak memenuhi syarat untuk perubahan jadwal."
                        );
                    }

                    if (booking.rescheduleCount >= MAX_RESCHEDULES_PER_BOOKING) {
                        throw new ValidationError(
                            "Pemesanan ini telah mencapai batas maksimal perubahan jadwal."
                        );
                    }

                    const now = new Date();
                    const bookingStartMinute =
                        booking.endMinute > 0
                            ? booking.startMinute
                            : getMinutesFromTimeDate(booking.startTime, false);
                    const oldStart = combineBookingDateAndTime(
                        booking.bookingDate,
                        booking.startTime,
                        bookingStartMinute
                    );
                    if (oldStart <= now) {
                        await tx.rescheduleRequest.update({
                            where: { id: request.id },
                            data: { status: "EXPIRED" },
                        });
                        throw new ValidationError(
                            "Jadwal bermain awal sudah dimulai atau terlewat, pengajuan kedaluwarsa."
                        );
                    }

                    const newStartMin =
                        request.newEndMinute > 0
                            ? request.newStartMinute
                            : getMinutesFromTimeDate(
                                  request.newStartTime,
                                  false
                              );
                    const newEndMin =
                        request.newEndMinute > 0
                            ? request.newEndMinute
                            : getMinutesFromTimeDate(
                                  request.newEndTime,
                                  true,
                                  newStartMin
                              );

                    const newStart = combineBookingDateAndTime(
                        request.newBookingDate,
                        request.newStartTime,
                        newStartMin
                    );
                    if (newStart <= now) {
                        throw new ValidationError(
                            "Jadwal baru yang diajukan sudah terlewat."
                        );
                    }

                    const durationHours = Math.round(
                        (newEndMin - newStartMin) / 60
                    );
                    const {
                        totalPrice: currentNewTotalPrice,
                        breakdown: currentNewBreakdown,
                    } = await calculateSlotPricing(
                        booking.fieldId,
                        booking.field.pricePerHour,
                        request.newBookingDate.getUTCDay(),
                        newStartMin,
                        durationHours
                    );

                    if (currentNewTotalPrice > booking.totalPrice) {
                        throw new ValidationError(
                            "Tarif pada jadwal baru saat ini melebihi total pembayaran awal. Silakan tolak pengajuan ini."
                        );
                    }

                    const activeBlock = await tx.fieldBlock.findFirst({
                        where: {
                            fieldId: booking.fieldId,
                            blockDate: request.newBookingDate,
                            OR: [
                                { isFullDay: true },
                                {
                                    startMinute: { lt: newEndMin },
                                    endMinute: { gt: newStartMin },
                                },
                            ],
                        },
                    });

                    if (activeBlock) {
                        throw new ConflictError(
                            "Slot waktu baru sedang diblokir atau dalam pemeliharaan. Silakan tolak pengajuan ini."
                        );
                    }

                    const overlappingBooking = await tx.booking.findFirst({
                        where: {
                            id: { not: booking.id },
                            fieldId: booking.fieldId,
                            bookingDate: request.newBookingDate,
                            status: { in: ["CONFIRMED", "PENDING"] },
                            startMinute: { lt: newEndMin },
                            endMinute: { gt: newStartMin },
                        },
                    });

                    if (overlappingBooking) {
                        throw new ConflictError(
                            "Slot waktu baru telah dipesan oleh pengguna lain. Silakan tolak pengajuan ini."
                        );
                    }

                    await tx.booking.update({
                        where: { id: booking.id },
                        data: {
                            bookingDate: request.newBookingDate,
                            startTime: request.newStartTime,
                            endTime: request.newEndTime,
                            startMinute: newStartMin,
                            endMinute: newEndMin,
                            priceBreakdown:
                                currentNewBreakdown as unknown as Prisma.InputJsonValue,
                            rescheduleCount: { increment: 1 },
                            lastRescheduledAt: now,
                        },
                    });

                    const updatedRequest = await tx.rescheduleRequest.update({
                        where: { id: request.id },
                        data: {
                            status: "APPROVED",
                            reviewedById: renterId,
                            reviewedAt: now,
                        },
                    });

                    return { updatedRequest, booking, request };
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
                    "Slot waktu baru baru saja dipesan oleh pengguna lain. Silakan coba lagi."
                );
            }
            throw error;
        }

        const { updatedRequest, booking, request } = result;
        if (booking.user?.email) {
            try {
                await sendRescheduleApprovedEmail({
                    to: booking.user.email,
                    recipientName: booking.user.fullName,
                    venueName: booking.field.venue.name,
                    fieldName: booking.field.name,
                    bookingId: booking.id,
                    oldDate: request.oldBookingDate.toISOString().split("T")[0],
                    oldTime: `${formatPrismaTimeHM(request.oldStartTime)} - ${formatPrismaTimeHM(request.oldEndTime)}`,
                    newDate: request.newBookingDate.toISOString().split("T")[0],
                    newTime: `${formatPrismaTimeHM(request.newStartTime)} - ${formatPrismaTimeHM(request.newEndTime)}`,
                });
            } catch (err) {
                logger.warn(
                    `[Reschedule] Failed to send approval email to ${booking.user.email}: ${err}`
                );
            }
        }

        return updatedRequest;
    }

    public async rejectRescheduleRequest(
        renterId: string,
        requestId: string,
        rejectionReason: string
    ) {
        const request = await prisma.rescheduleRequest.findFirst({
            where: {
                id: requestId,
                booking: {
                    field: {
                        venue: { renterId },
                    },
                },
            },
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

        if (!request) {
            throw new NotFoundError(
                "Pengajuan perubahan jadwal tidak ditemukan atau bukan milik tempat olahraga Anda."
            );
        }

        if (request.status !== "PENDING") {
            throw new ValidationError(
                "Pengajuan perubahan jadwal ini sudah diproses atau tidak lagi aktif."
            );
        }

        const updatedRequest = await prisma.rescheduleRequest.update({
            where: { id: request.id },
            data: {
                status: "REJECTED",
                rejectionReason: rejectionReason.trim(),
                reviewedById: renterId,
                reviewedAt: new Date(),
            },
        });

        const { booking } = request;
        if (booking.user?.email) {
            try {
                await sendRescheduleRejectedEmail({
                    to: booking.user.email,
                    recipientName: booking.user.fullName,
                    venueName: booking.field.venue.name,
                    fieldName: booking.field.name,
                    bookingId: booking.id,
                    oldDate: request.oldBookingDate.toISOString().split("T")[0],
                    oldTime: `${formatPrismaTimeHM(request.oldStartTime)} - ${formatPrismaTimeHM(request.oldEndTime)}`,
                    newDate: request.newBookingDate.toISOString().split("T")[0],
                    newTime: `${formatPrismaTimeHM(request.newStartTime)} - ${formatPrismaTimeHM(request.newEndTime)}`,
                    rejectionReason: updatedRequest.rejectionReason,
                });
            } catch (err) {
                logger.warn(
                    `[Reschedule] Failed to send rejection email to ${booking.user.email}: ${err}`
                );
            }
        }

        return updatedRequest;
    }
}
