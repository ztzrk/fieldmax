import { Prisma, User } from "@prisma/client";
import imagekit from "../lib/imagekit";
import prisma from "../db";
import {
    CreateField,
    UpdateField,
    GetAvailability,
    UpsertFieldSchedules,
    CreateFieldBlock,
    FieldPricingRuleInput,
} from "../schemas/fields.schema";
import { Pagination } from "../schemas/pagination.schema";
import {
    ConflictError,
    CustomError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from "../utils/errors";
import {
    calculateSlotPricing,
    hhmmToMinutes,
    minutesToHHMM,
    minutesToPrismaTime,
    normalizeFieldRefundPolicyInput,
    resolveEffectiveDaySchedule,
    resolveEffectiveRefundPolicy,
} from "../utils/bookingSchedule";

export class FieldsService {
    private buildOrderBy(
        sortBy?: string,
        sortOrder?: "asc" | "desc"
    ): Prisma.FieldOrderByWithRelationInput[] {
        let primary: Prisma.FieldOrderByWithRelationInput = {
            venue: { name: "asc" },
        };
        if (sortBy && sortOrder) {
            if (sortBy === "venue.name" || sortBy === "venue_name") {
                primary = { venue: { name: sortOrder } };
            } else if (
                sortBy === "sportType.name" ||
                sortBy === "sportType_name"
            ) {
                primary = { sportType: { name: sortOrder } };
            } else {
                const allowedFields = [
                    "name",
                    "pricePerHour",
                    "isClosed",
                    "status",
                    "createdAt",
                ];
                if (allowedFields.includes(sortBy)) {
                    primary = { [sortBy]: sortOrder };
                }
            }
        }
        return [primary, { name: "asc" }, { id: "asc" }];
    }

    public async findAll(query: Pagination) {
        const {
            page = 1,
            limit = 10,
            search,
            status,
            isClosed,
            sportTypeId,
            minPrice,
            maxPrice,
        } = query;
        const pageNum = Number(page);
        const limitNum = Number(limit);
        const skip = (pageNum - 1) * limitNum;
        const validStatuses = status?.filter(
            (s): s is "PENDING" | "APPROVED" | "REJECTED" => s !== "DRAFT"
        );
        const whereCondition: Prisma.FieldWhereInput = {
            ...(search
                ? {
                      OR: [
                          {
                              name: {
                                  contains: search,
                                  mode: "insensitive",
                              },
                          },
                          {
                              venue: {
                                  name: {
                                      contains: search,
                                      mode: "insensitive",
                                  },
                              },
                          },
                      ],
                  }
                : {}),
            ...(validStatuses?.length ? { status: { in: validStatuses } } : {}),
            ...(isClosed?.length === 1 ? { isClosed: isClosed[0] } : {}),
            ...(sportTypeId?.length
                ? { sportTypeId: { in: sportTypeId } }
                : {}),
            ...(minPrice !== undefined || maxPrice !== undefined
                ? {
                      pricePerHour: {
                          ...(minPrice !== undefined ? { gte: Number(minPrice) } : {}),
                          ...(maxPrice !== undefined ? { lte: Number(maxPrice) } : {}),
                      },
                  }
                : {}),
        };
        const [fields, total] = [
            await prisma.field.findMany({
                where: whereCondition,
                select: {
                    id: true,
                    name: true,
                    isClosed: true,
                    pricePerHour: true,
                    status: true,
                    isRefundable: true,
                    refundDeadlineHours: true,
                    sportType: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                    venue: {
                        select: {
                            name: true,
                            isRefundable: true,
                            refundDeadlineHours: true,
                        },
                    },
                    photos: {
                        take: 6,
                        orderBy: [{ isFeatured: "desc" }, { createdAt: "asc" }],
                        select: {
                            url: true,
                        },
                    },
                },
                orderBy: this.buildOrderBy(query.sortBy, query.sortOrder),
                skip: skip,
                take: limitNum,
            }),
            await prisma.field.count({ where: whereCondition }),
        ];
        // ... (lines 87-103 omitted for brevity, assuming they don't use 'limit' or 'page' directly in a way that breaks)

        const fieldIds = fields.map((f) => f.id);

        const aggregations = await prisma.review.groupBy({
            by: ["fieldId"],
            _avg: { rating: true },
            _count: { rating: true },
            where: { fieldId: { in: fieldIds } },
        });

        const fieldsWithRating = fields.map((field) => {
            const stats = aggregations.find((a) => a.fieldId === field.id);
            const policy = resolveEffectiveRefundPolicy(field, field.venue);
            return {
                ...field,
                effectiveIsRefundable: policy.isRefundable,
                effectiveRefundDeadlineHours: policy.refundDeadlineHours,
                refundPolicySource: policy.source,
                rating: stats?._avg?.rating || 0,
                reviewCount: stats?._count?.rating || 0,
            };
        });

        const totalPages = Math.ceil(total / limitNum);
        return {
            data: fieldsWithRating,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages,
            },
        };
    }

    public async findAllForRenter(renterId: string, query: Pagination) {
        const {
            page = 1,
            limit = 10,
            search,
            status,
            isClosed,
            sportTypeId,
            sortBy,
            sortOrder,
        } = query;
        const pageNum = Number(page);
        const limitNum = Number(limit);
        const skip = (pageNum - 1) * limitNum;

        const validStatuses = status?.filter(
            (s): s is "PENDING" | "APPROVED" | "REJECTED" => s !== "DRAFT"
        );
        const whereCondition: Prisma.FieldWhereInput = {
            venue: {
                renterId: renterId,
            },
            ...(search
                ? {
                      OR: [
                          { name: { contains: search, mode: "insensitive" } },
                          {
                              venue: {
                                  name: {
                                      contains: search,
                                      mode: "insensitive",
                                  },
                              },
                          },
                          {
                              sportType: {
                                  name: {
                                      contains: search,
                                      mode: "insensitive",
                                  },
                              },
                          },
                      ],
                  }
                : {}),
            ...(validStatuses?.length ? { status: { in: validStatuses } } : {}),
            ...(isClosed?.length === 1 ? { isClosed: isClosed[0] } : {}),
            ...(sportTypeId?.length
                ? { sportTypeId: { in: sportTypeId } }
                : {}),
        };

        const [fields, total] = [
            await prisma.field.findMany({
                where: whereCondition,
                select: {
                    id: true,
                    name: true,
                    isClosed: true,
                    pricePerHour: true,
                    status: true,
                    isRefundable: true,
                    refundDeadlineHours: true,
                    sportType: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                    venue: {
                        select: {
                            name: true,
                            isRefundable: true,
                            refundDeadlineHours: true,
                        },
                    },
                    photos: {
                        take: 6,
                        orderBy: [{ isFeatured: "desc" }, { createdAt: "asc" }],
                        select: {
                            url: true,
                        },
                    },
                },
                orderBy: this.buildOrderBy(sortBy, sortOrder),
                skip,
                take: limitNum,
            }),
            await prisma.field.count({ where: whereCondition }),
        ];

        const fieldsWithPolicy = fields.map((field) => {
            const policy = resolveEffectiveRefundPolicy(field, field.venue);
            return {
                ...field,
                effectiveIsRefundable: policy.isRefundable,
                effectiveRefundDeadlineHours: policy.refundDeadlineHours,
                refundPolicySource: policy.source,
            };
        });

        const totalPages = Math.ceil(total / limitNum);

        return {
            data: fieldsWithPolicy,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages,
            },
        };
    }

    public async findById(id: string, reviewQuery?: any) {
        const { page = 1, limit = 10, ratings } = reviewQuery || {};
        const skip = (page - 1) * limit;

        const reviewWhere: any = { fieldId: id };
        if (ratings && ratings.length > 0) {
            reviewWhere.rating = { in: ratings };
        }

        const todayStrWib = new Date(Date.now() + 7 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[0];

        const [field, rating, reviews, totalReviews, ratingGroup] =
            await prisma.$transaction([
                prisma.field.findUnique({
                    where: { id },
                    include: {
                        sportType: true,
                        venue: {
                            include: {
                                schedules: true,
                            },
                        },
                        schedules: {
                            orderBy: { dayOfWeek: "asc" },
                        },
                        pricingRules: {
                            orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
                        },
                        blocks: {
                            where: {
                                blockDate: {
                                    gte: new Date(todayStrWib),
                                },
                            },
                            orderBy: [
                                { blockDate: "asc" },
                                { startMinute: "asc" },
                            ],
                        },
                        photos: true,
                    },
                }),
                prisma.review.aggregate({
                    _avg: { rating: true },
                    _count: { rating: true },
                    where: { fieldId: id },
                }),
                prisma.review.findMany({
                    where: reviewWhere,
                    include: {
                        user: {
                            select: {
                                fullName: true,
                                profile: {
                                    select: {
                                        profilePictureUrl: true,
                                    },
                                },
                            },
                        },
                    },
                    orderBy: { createdAt: "desc" },
                    skip: Number(skip),
                    take: Number(limit),
                }),
                prisma.review.count({ where: reviewWhere }),
                prisma.review.groupBy({
                    by: ["rating"],
                    _count: {
                        rating: true,
                    },
                    where: { fieldId: id },
                    orderBy: { rating: "desc" },
                }),
            ]);

        if (!field) throw new NotFoundError("Field not found");

        const totalPages = Math.ceil(totalReviews / limit);
        const ratingCounts: Record<string, number> = {
            "5": 0,
            "4": 0,
            "3": 0,
            "2": 0,
            "1": 0,
        };
        for (const group of ratingGroup) {
            const countObj =
                typeof group._count === "object" && group._count !== null
                    ? group._count
                    : undefined;
            ratingCounts[String(group.rating)] = countObj?.rating ?? 0;
        }

        const policy = resolveEffectiveRefundPolicy(field, field.venue);

        const response = {
            ...field,
            effectiveIsRefundable: policy.isRefundable,
            effectiveRefundDeadlineHours: policy.refundDeadlineHours,
            refundPolicySource: policy.source,
            rating: rating._avg.rating || 0,
            reviewCount: rating._count.rating || 0,
            ratingCounts,
            reviews: {
                data: reviews,
                meta: {
                    total: totalReviews,
                    page: Number(page),
                    limit: Number(limit),
                    totalPages,
                },
            },
        };
        return response;
    }

    public async create(data: CreateField, user: User) {
        const venue = await prisma.venue.findUnique({
            where: { id: data.venueId },
        });
        if (!venue) throw new NotFoundError("Venue not found.");

        if (venue.status !== "APPROVED") {
            throw new ValidationError(
                "Fields can only be added to approved venues.",
            );
        }

        if (user.role === "RENTER" && venue.renterId !== user.id) {
            throw new ForbiddenError("Forbidden: You do not own this venue.");
        }

        const normalizedRefund = normalizeFieldRefundPolicyInput({
            isRefundable: data.isRefundable,
            refundDeadlineHours: data.refundDeadlineHours,
        });

        return prisma.field.create({
            data: {
                ...data,
                ...normalizedRefund,
            },
        });
    }

    public async update(fieldId: string, data: UpdateField, user: User) {
        const fieldToUpdate = await prisma.field.findUnique({
            where: { id: fieldId },
            select: { venue: { select: { renterId: true } } },
        });
        if (!fieldToUpdate) throw new NotFoundError("Field not found.");

        if (
            user.role === "RENTER" &&
            fieldToUpdate.venue.renterId !== user.id
        ) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        const normalizedRefund = normalizeFieldRefundPolicyInput({
            isRefundable: data.isRefundable,
            refundDeadlineHours: data.refundDeadlineHours,
        });

        return prisma.field.update({
            where: { id: fieldId },
            data: {
                ...data,
                ...normalizedRefund,
            },
        });
    }

    public async delete(fieldId: string, user: User) {
        const fieldToDelete = await prisma.field.findUnique({
            where: { id: fieldId },
            select: { venue: { select: { renterId: true } } },
        });
        if (!fieldToDelete) throw new NotFoundError("Field not found.");

        if (
            user.role === "RENTER" &&
            fieldToDelete.venue.renterId !== user.id
        ) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        return prisma.field.delete({ where: { id: fieldId } });
    }

    public async deleteMultiple(ids: string[], user?: User) {
        if (!user || user.role === "USER") {
            throw new ForbiddenError(
                "Forbidden: Regular users cannot delete fields."
            );
        }

        if (user.role === "RENTER") {
            const fieldsToCheck = await prisma.field.findMany({
                where: {
                    id: { in: ids },
                    venue: { renterId: user.id },
                },
                select: { id: true },
            });

            if (fieldsToCheck.length !== ids.length) {
                throw new ForbiddenError(
                    "Forbidden: You do not own all the fields you are trying to delete.",
                );
            }
        }

        const deletedFields = await prisma.field.deleteMany({
            where: { id: { in: ids } },
        });
        return deletedFields;
    }

    public async approve(id: string) {
        const fieldWithPhotoCount = await prisma.field.findUnique({
            where: { id },
            include: {
                _count: {
                    select: { photos: true },
                },
            },
        });

        if (!fieldWithPhotoCount) {
            throw new NotFoundError("Field not found.");
        }

        if (fieldWithPhotoCount._count.photos < 1) {
            throw new ValidationError(
                "Field must have at least 1 photo to be approved.",
            );
        }

        return prisma.field.update({
            where: { id },
            data: { status: "APPROVED" },
        });
    }

    public async reject(id: string, data: { rejectionReason: string }) {
        return prisma.field.update({
            where: { id },
            data: {
                status: "REJECTED",
                rejectionReason: data.rejectionReason,
            },
        });
    }

    public async resubmit(id: string) {
        const fieldToUpdate = await prisma.field.findUnique({ where: { id } });

        if (!fieldToUpdate) {
            throw new NotFoundError("Field not found.");
        }

        if (fieldToUpdate.status !== "REJECTED") {
            throw new ValidationError(
                "Only rejected fields can be resubmitted.",
            );
        }

        return prisma.field.update({
            where: { id },
            data: {
                status: "PENDING",
                rejectionReason: null,
            },
        });
    }

    public async addPhotos(
        fieldId: string,
        files: Express.Multer.File[],
        user: User,
    ) {
        const uploadPromises = files.map((file) => {
            const cleanName = file.originalname.trim().replace(/\s+/g, "-");
            const fileName = `${fieldId}-${Date.now()}-${cleanName}`;

            return imagekit.upload({
                file: file.buffer,
                fileName: fileName,
                folder: "field-photos",
            });
        });

        const uploadResults = await Promise.all(uploadPromises);

        const photoDataToSave = uploadResults.map((result) => {
            if (!result.url) {
                throw new CustomError("Image upload did not return a URL", 500, "UPLOAD_FAILED");
            }

            return { fieldId, url: result.url };
        });

        return prisma.fieldPhoto.createMany({ data: photoDataToSave });
    }

    public async deletePhoto(photoId: string) {
        const photo = await prisma.fieldPhoto.findUnique({
            where: { id: photoId },
        });
        if (!photo) throw new NotFoundError("Photo not found");

        // Similar to venue photos, we're skipping actual deletion from ImageKit
        // as we lack the fileId in the schema.
        // If strict cleanup was required, we'd need to store fileId from the upload result.

        return prisma.fieldPhoto.delete({
            where: { id: photoId },
        });
    }

    public async getAvailability(fieldId: string, query: GetAvailability) {
        const includeMeta = query.includeMeta === "true";
        const field = await prisma.field.findUnique({
            where: { id: fieldId },
            select: {
                isClosed: true,
                venueId: true,
                pricePerHour: true,
            },
        });

        if (!field || field.isClosed) {
            return includeMeta
                ? { slots: [], scheduleSource: "NONE" as const, blocks: [] }
                : [];
        }

        const targetDateStr = query.date.split("T")[0];
        const targetDate = new Date(targetDateStr);
        const dayOfWeek = targetDate.getUTCDay();

        const effectiveSchedule = await resolveEffectiveDaySchedule(
            fieldId,
            field.venueId,
            dayOfWeek
        );

        const blocks = await prisma.fieldBlock.findMany({
            where: {
                fieldId,
                blockDate: targetDate,
            },
            orderBy: { startMinute: "asc" },
            select: {
                id: true,
                startMinute: true,
                endMinute: true,
                isFullDay: true,
                reason: true,
                note: true,
            },
        });

        if (
            effectiveSchedule.closed ||
            blocks.some((b) => b.isFullDay)
        ) {
            return includeMeta
                ? {
                      slots: [],
                      scheduleSource: effectiveSchedule.source,
                      blocks,
                  }
                : [];
        }

        const bookings = await prisma.booking.findMany({
            where: {
                fieldId,
                bookingDate: targetDate,
                status: { in: ["CONFIRMED", "PENDING"] },
                ...(query.excludeBookingId
                    ? { id: { not: query.excludeBookingId } }
                    : {}),
            },
            select: {
                startMinute: true,
                endMinute: true,
                startTime: true,
                endTime: true,
            },
        });

        const normalizedBookings = bookings.map((b) => {
            const sMin =
                b.endMinute > 0
                    ? b.startMinute
                    : b.startTime.getUTCHours() * 60 +
                      b.startTime.getUTCMinutes();
            const rawEMin =
                b.endMinute > 0
                    ? b.endMinute
                    : b.endTime.getUTCHours() * 60 + b.endTime.getUTCMinutes();
            const eMin = rawEMin === 0 && sMin > 0 ? 1440 : rawEMin;
            return { startMinute: sMin, endMinute: eMin };
        });

        const totalDurationHours = Math.floor(
            (effectiveSchedule.closeMinute - effectiveSchedule.openMinute) / 60
        );
        const pricingInfo =
            totalDurationHours > 0
                ? await calculateSlotPricing(
                      fieldId,
                      field.pricePerHour,
                      dayOfWeek,
                      effectiveSchedule.openMinute,
                      totalDurationHours
                  )
                : { breakdown: [] };

        const detailedSlots: {
            time: string;
            pricePerHour: number;
            tierName: string | null;
        }[] = [];

        let slotStart = effectiveSchedule.openMinute;
        let idx = 0;

        while (slotStart + 60 <= effectiveSchedule.closeMinute) {
            const slotEnd = slotStart + 60;

            const isBooked = normalizedBookings.some(
                (b) => b.startMinute < slotEnd && b.endMinute > slotStart
            );
            const isBlocked = blocks.some(
                (blk) =>
                    blk.isFullDay ||
                    (blk.startMinute < slotEnd && blk.endMinute > slotStart)
            );

            if (!isBooked && !isBlocked) {
                const slotMeta = pricingInfo.breakdown[idx];
                detailedSlots.push({
                    time: minutesToHHMM(slotStart),
                    pricePerHour: slotMeta
                        ? slotMeta.pricePerHour
                        : field.pricePerHour,
                    tierName: slotMeta ? slotMeta.tierName : null,
                });
            }

            slotStart += 60;
            idx += 1;
        }

        if (includeMeta) {
            return {
                slots: detailedSlots,
                scheduleSource: effectiveSchedule.source,
                blocks,
            };
        }

        return detailedSlots.map((s) => s.time);
    }

    public async upsertFieldSchedules(
        fieldId: string,
        data: UpsertFieldSchedules,
        user: User
    ) {
        const field = await prisma.field.findUnique({
            where: { id: fieldId },
            include: { venue: { select: { renterId: true } } },
        });
        if (!field) throw new NotFoundError("Field not found.");
        if (user.role === "RENTER" && field.venue.renterId !== user.id) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        const uniqueSchedules = Array.from(
            new Map(data.schedules.map((s) => [s.dayOfWeek, s])).values()
        );

        return prisma.$transaction(async (tx) => {
            await tx.fieldSchedule.deleteMany({ where: { fieldId } });
            if (uniqueSchedules.length > 0) {
                await tx.fieldSchedule.createMany({
                    data: uniqueSchedules.map((s) => {
                        const openMinute = hhmmToMinutes(s.openTime);
                        const closeMinute = hhmmToMinutes(s.closeTime);
                        return {
                            fieldId,
                            dayOfWeek: s.dayOfWeek,
                            openMinute,
                            closeMinute,
                            openTime: minutesToPrismaTime(openMinute),
                            closeTime: minutesToPrismaTime(closeMinute),
                        };
                    }),
                });
            }
            return tx.fieldSchedule.findMany({
                where: { fieldId },
                orderBy: { dayOfWeek: "asc" },
            });
        });
    }

    public async getFieldBlocks(fieldId: string) {
        return prisma.fieldBlock.findMany({
            where: { fieldId },
            orderBy: [{ blockDate: "asc" }, { startMinute: "asc" }],
        });
    }

    public async createFieldBlock(
        fieldId: string,
        data: CreateFieldBlock,
        user: User
    ) {
        const field = await prisma.field.findUnique({
            where: { id: fieldId },
            include: { venue: { select: { renterId: true } } },
        });
        if (!field) throw new NotFoundError("Field not found.");
        if (user.role === "RENTER" && field.venue.renterId !== user.id) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        const startDateStr = data.startDate.split("T")[0];
        const endDateStr = (data.endDate || data.startDate).split("T")[0];

        const dates: Date[] = [];
        let cursor = new Date(`${startDateStr}T00:00:00.000Z`);
        const endCursor = new Date(`${endDateStr}T00:00:00.000Z`);
        while (cursor <= endCursor) {
            dates.push(new Date(cursor));
            cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
            if (dates.length > 90) {
                throw new ValidationError(
                    "Rentang blokir maksimal 90 hari dalam satu pengajuan."
                );
            }
        }

        const startMinute = data.isFullDay
            ? 0
            : hhmmToMinutes(data.startTime!);
        const endMinute = data.isFullDay ? 1440 : hhmmToMinutes(data.endTime!);

        return prisma.$transaction(
            async (tx) => {
                const conflictingBookings = await tx.booking.findMany({
                    where: {
                        fieldId,
                        bookingDate: { in: dates },
                        status: { in: ["CONFIRMED", "PENDING"] },
                        ...(data.isFullDay
                            ? {}
                            : {
                                  startMinute: { lt: endMinute },
                                  endMinute: { gt: startMinute },
                              }),
                    },
                    select: {
                        id: true,
                        bookingDate: true,
                        startMinute: true,
                        endMinute: true,
                        user: { select: { fullName: true } },
                    },
                });

                if (conflictingBookings.length > 0) {
                    const summary = conflictingBookings
                        .slice(0, 3)
                        .map((b) => {
                            const d = b.bookingDate.toISOString().split("T")[0];
                            return `#${b.id.slice(0, 8).toUpperCase()} (${d} ${minutesToHHMM(b.startMinute)}-${minutesToHHMM(b.endMinute)}, ${b.user.fullName})`;
                        })
                        .join("; ");
                    const extra =
                        conflictingBookings.length > 3
                            ? ` dan ${conflictingBookings.length - 3} lainnya`
                            : "";
                    throw new ConflictError(
                        `Tidak dapat memblokir jadwal karena masih ada ${conflictingBookings.length} pemesanan aktif yang bentrok: ${summary}${extra}. Selesaikan atau batalkan pemesanan tersebut terlebih dahulu.`
                    );
                }

                await tx.fieldBlock.createMany({
                    data: dates.map((blockDate) => ({
                        fieldId,
                        blockDate,
                        startMinute,
                        endMinute,
                        isFullDay: data.isFullDay,
                        reason: data.reason,
                        note: data.note?.trim() || null,
                        createdById: user.id,
                    })),
                });

                return tx.fieldBlock.findMany({
                    where: { fieldId, blockDate: { in: dates } },
                    orderBy: [{ blockDate: "asc" }, { startMinute: "asc" }],
                });
            },
            {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                maxWait: 5000,
                timeout: 10000,
            }
        );
    }

    public async deleteFieldBlock(
        fieldId: string,
        blockId: string,
        user: User
    ) {
        const block = await prisma.fieldBlock.findFirst({
            where: { id: blockId, fieldId },
            include: {
                field: { include: { venue: { select: { renterId: true } } } },
            },
        });
        if (!block) throw new NotFoundError("Blokir jadwal tidak ditemukan.");
        if (
            user.role === "RENTER" &&
            block.field.venue.renterId !== user.id
        ) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        return prisma.fieldBlock.delete({ where: { id: blockId } });
    }

    public async createPricingRule(
        fieldId: string,
        data: FieldPricingRuleInput,
        user: User
    ) {
        const field = await prisma.field.findUnique({
            where: { id: fieldId },
            include: { venue: { select: { renterId: true } } },
        });
        if (!field) throw new NotFoundError("Field not found.");
        if (user.role === "RENTER" && field.venue.renterId !== user.id) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        const startMinute = hhmmToMinutes(data.startTime);
        const endMinute = hhmmToMinutes(data.endTime);

        return prisma.fieldPricingRule.create({
            data: {
                fieldId,
                name: data.name,
                daysOfWeek: Array.from(new Set(data.daysOfWeek)).sort(
                    (a, b) => a - b
                ),
                startMinute,
                endMinute,
                pricePerHour: data.pricePerHour,
                priority: data.priority ?? 0,
                isActive: data.isActive ?? true,
            },
        });
    }

    public async updatePricingRule(
        fieldId: string,
        ruleId: string,
        data: FieldPricingRuleInput,
        user: User
    ) {
        const rule = await prisma.fieldPricingRule.findFirst({
            where: { id: ruleId, fieldId },
            include: {
                field: { include: { venue: { select: { renterId: true } } } },
            },
        });
        if (!rule) throw new NotFoundError("Aturan tarif tidak ditemukan.");
        if (
            user.role === "RENTER" &&
            rule.field.venue.renterId !== user.id
        ) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        return prisma.fieldPricingRule.update({
            where: { id: ruleId },
            data: {
                name: data.name,
                daysOfWeek: Array.from(new Set(data.daysOfWeek)).sort(
                    (a, b) => a - b
                ),
                startMinute: hhmmToMinutes(data.startTime),
                endMinute: hhmmToMinutes(data.endTime),
                pricePerHour: data.pricePerHour,
                priority: data.priority ?? 0,
                isActive: data.isActive ?? true,
            },
        });
    }

    public async deletePricingRule(
        fieldId: string,
        ruleId: string,
        user: User
    ) {
        const rule = await prisma.fieldPricingRule.findFirst({
            where: { id: ruleId, fieldId },
            include: {
                field: { include: { venue: { select: { renterId: true } } } },
            },
        });
        if (!rule) throw new NotFoundError("Aturan tarif tidak ditemukan.");
        if (
            user.role === "RENTER" &&
            rule.field.venue.renterId !== user.id
        ) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        return prisma.fieldPricingRule.delete({ where: { id: ruleId } });
    }

    public async toggleClosure(fieldId: string, isClosed: boolean, user: User) {
        const field = await prisma.field.findUnique({
            where: { id: fieldId },
            include: { venue: true },
        });

        if (!field) throw new NotFoundError("Field not found.");

        if (user.role === "RENTER" && field.venue.renterId !== user.id) {
            throw new ForbiddenError("Forbidden: You do not own this field.");
        }

        return prisma.field.update({
            where: { id: fieldId },
            data: { isClosed },
        });
    }

    private parseDate(dateString: string): Date {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) {
            throw new ValidationError("Invalid date provided.");
        }
        return date;
    }
}
