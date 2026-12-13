import { z } from "zod";
import {
    csvBooleanArray,
    csvEnumArray,
    csvStringArray,
} from "./pagination.js";
import { reviewResponseSchema } from "./review.js";

export const fieldPhotoSchema = z.object({
    id: z.string().uuid().optional(),
    url: z.string().url(),
    isFeatured: z.boolean().default(false).optional(),
});

export type FieldPhoto = z.infer<typeof fieldPhotoSchema>;

const nullableRefundDeadlineHoursSchema = z
    .union([
        z.null(),
        z.coerce
            .number()
            .int("Batas waktu refund harus berupa bilangan bulat")
            .min(1, "Batas waktu refund minimal 1 jam")
            .max(720, "Batas waktu refund maksimal 720 jam (30 hari)"),
    ])
    .optional();

export const createFieldSchema = z.object({
    name: z.string().min(1, "Field name is required"),
    venueId: z.string().uuid("Invalid venue ID"),
    sportTypeId: z.string().uuid("Invalid sport type ID"),
    pricePerHour: z.coerce.number().min(0, "Price must be at least 0"),
    description: z.string().optional().nullable(),
    isClosed: z.boolean().optional(),
    isRefundable: z.boolean().nullable().optional(),
    refundDeadlineHours: nullableRefundDeadlineHoursSchema,
});

export type CreateField = z.infer<typeof createFieldSchema>;
export const fieldFormSchema = createFieldSchema;
export type FieldFormSchema = CreateField;

export const updateFieldSchema = z.object({
    name: z.string().min(1).optional(),
    sportTypeId: z.string().uuid().optional(),
    pricePerHour: z.coerce.number().min(0).optional(),
    description: z.string().optional().nullable(),
    isClosed: z.boolean().optional(),
    isRefundable: z.boolean().nullable().optional(),
    refundDeadlineHours: nullableRefundDeadlineHoursSchema,
});

export type UpdateField = z.infer<typeof updateFieldSchema>;

export const rejectFieldSchema = z.object({
    rejectionReason: z.string().min(1, "Rejection reason is required"),
});

export type RejectField = z.infer<typeof rejectFieldSchema>;

export const toggleFieldClosureSchema = z.object({
    isClosed: z.boolean(),
});

export type ToggleFieldClosure = z.infer<typeof toggleFieldClosureSchema>;

export const deleteMultipleFieldsSchema = z.object({
    ids: z.array(z.string().uuid()).min(1),
});

export type DeleteMultipleFields = z.infer<typeof deleteMultipleFieldsSchema>;

export const getAvailabilitySchema = z.object({
    date: z
        .string()
        .date()
        .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    excludeBookingId: z.string().uuid().optional(),
    includeMeta: z.enum(["true", "false"]).optional(),
});

export type GetAvailability = z.infer<typeof getAvailabilitySchema>;

export const BlockReason = {
    MAINTENANCE: "MAINTENANCE",
    HOLIDAY: "HOLIDAY",
    TOURNAMENT: "TOURNAMENT",
    WALK_IN: "WALK_IN",
    OTHER: "OTHER",
} as const;

export type BlockReasonType = (typeof BlockReason)[keyof typeof BlockReason];

function parseHHMMToMinutes(val: string): number {
    const [h, m] = val.split(":").map(Number);
    return h * 60 + m;
}

const openHHMMRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const closeHHMMRegex = /^(?:([01]\d|2[0-3]):[0-5]\d|24:00)$/;

export const fieldScheduleItemSchema = z
    .object({
        dayOfWeek: z.number().int().min(0).max(6),
        openTime: z
            .string()
            .regex(openHHMMRegex, "Format jam buka harus HH:mm"),
        closeTime: z
            .string()
            .regex(closeHHMMRegex, "Format jam tutup harus HH:mm (maks. 24:00)"),
    })
    .refine(
        (d) =>
            parseHHMMToMinutes(d.closeTime) > parseHHMMToMinutes(d.openTime),
        {
            message: "Jam tutup harus lebih besar dari jam buka",
            path: ["closeTime"],
        }
    );

export type FieldScheduleItem = z.infer<typeof fieldScheduleItemSchema>;

export const upsertFieldSchedulesSchema = z.object({
    schedules: z.array(fieldScheduleItemSchema),
});

export type UpsertFieldSchedules = z.infer<typeof upsertFieldSchedulesSchema>;

export const fieldScheduleResponseSchema = z.object({
    id: z.string().uuid().optional(),
    fieldId: z.string().uuid().optional(),
    dayOfWeek: z.number().int().min(0).max(6),
    openTime: z.union([z.string(), z.date()]),
    closeTime: z.union([z.string(), z.date()]),
    openMinute: z.number().int().optional(),
    closeMinute: z.number().int().optional(),
});

export type FieldScheduleResponse = z.infer<typeof fieldScheduleResponseSchema>;

export const createFieldBlockSchema = z
    .object({
        startDate: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
        endDate: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
            .optional(),
        isFullDay: z.boolean().default(true),
        startTime: z
            .string()
            .regex(openHHMMRegex, "Format jam mulai harus HH:mm")
            .optional(),
        endTime: z
            .string()
            .regex(closeHHMMRegex, "Format jam selesai harus HH:mm (maks. 24:00)")
            .optional(),
        reason: z
            .enum(["MAINTENANCE", "HOLIDAY", "TOURNAMENT", "WALK_IN", "OTHER"])
            .default("MAINTENANCE"),
        note: z.string().max(500).optional(),
    })
    .refine(
        (d) => !d.endDate || d.endDate >= d.startDate,
        {
            message: "Tanggal akhir tidak boleh lebih kecil dari tanggal mulai",
            path: ["endDate"],
        }
    )
    .refine(
        (d) => {
            if (d.isFullDay) return true;
            if (!d.startTime || !d.endTime) return false;
            return (
                parseHHMMToMinutes(d.endTime) >
                parseHHMMToMinutes(d.startTime)
            );
        },
        {
            message:
                "Untuk blokir per jam, jam mulai dan jam selesai wajib diisi serta jam selesai harus lebih besar",
            path: ["endTime"],
        }
    );

export type CreateFieldBlock = z.infer<typeof createFieldBlockSchema>;

export const fieldBlockResponseSchema = z.object({
    id: z.string().uuid(),
    fieldId: z.string().uuid(),
    blockDate: z.string(),
    startMinute: z.number().int(),
    endMinute: z.number().int(),
    isFullDay: z.boolean(),
    reason: z.enum([
        "MAINTENANCE",
        "HOLIDAY",
        "TOURNAMENT",
        "WALK_IN",
        "OTHER",
    ]),
    note: z.string().nullable().optional(),
    createdById: z.string().uuid(),
    createdAt: z.string(),
});

export type FieldBlockResponse = z.infer<typeof fieldBlockResponseSchema>;

export const fieldPricingRuleSchema = z
    .object({
        name: z.string().trim().min(1, "Nama aturan tarif wajib diisi").max(80),
        daysOfWeek: z
            .array(z.number().int().min(0).max(6))
            .min(1, "Pilih minimal 1 hari"),
        startTime: z
            .string()
            .regex(openHHMMRegex, "Format jam mulai harus HH:mm"),
        endTime: z
            .string()
            .regex(closeHHMMRegex, "Format jam selesai harus HH:mm (maks. 24:00)"),
        pricePerHour: z.coerce
            .number()
            .min(0, "Harga per jam tidak boleh negatif"),
        priority: z.coerce.number().int().min(0).max(100).default(0),
        isActive: z.boolean().default(true),
    })
    .refine(
        (d) =>
            parseHHMMToMinutes(d.endTime) > parseHHMMToMinutes(d.startTime),
        {
            message: "Jam selesai harus lebih besar dari jam mulai",
            path: ["endTime"],
        }
    );

export type FieldPricingRuleInput = z.infer<typeof fieldPricingRuleSchema>;

export const fieldPricingRuleResponseSchema = z.object({
    id: z.string().uuid(),
    fieldId: z.string().uuid(),
    name: z.string(),
    daysOfWeek: z.array(z.number().int()),
    startMinute: z.number().int(),
    endMinute: z.number().int(),
    pricePerHour: z.number(),
    priority: z.number().int(),
    isActive: z.boolean(),
    createdAt: z.string(),
    updatedAt: z.string(),
});

export type FieldPricingRuleResponse = z.infer<
    typeof fieldPricingRuleResponseSchema
>;

export const availabilitySlotSchema = z.object({
    time: z.string(),
    pricePerHour: z.number(),
    tierName: z.string().nullable().optional(),
});

export type AvailabilitySlot = z.infer<typeof availabilitySlotSchema>;

export const availabilityDetailsSchema = z.object({
    slots: z.array(availabilitySlotSchema),
    scheduleSource: z.enum(["FIELD", "VENUE", "NONE"]),
    blocks: z.array(
        z.object({
            id: z.string().uuid(),
            startMinute: z.number().int(),
            endMinute: z.number().int(),
            isFullDay: z.boolean(),
            reason: z.enum([
                "MAINTENANCE",
                "HOLIDAY",
                "TOURNAMENT",
                "WALK_IN",
                "OTHER",
            ]),
            note: z.string().nullable().optional(),
        })
    ),
});

export type AvailabilityDetails = z.infer<typeof availabilityDetailsSchema>;

export const fieldQuerySchema = z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().optional(),
    sportTypeId: csvStringArray(),
    venueId: z.string().optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    status: csvEnumArray(["DRAFT", "PENDING", "APPROVED", "REJECTED"]),
    isClosed: csvBooleanArray(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
});

export type FieldQuerySchema = z.infer<typeof fieldQuerySchema>;

export const fieldResponseSchema = z.object({
    id: z.string().uuid(),
    name: z.string(),
    pricePerHour: z.number().min(0),
    isClosed: z.boolean(),
    isRefundable: z.boolean().nullable().optional(),
    refundDeadlineHours: z.number().int().nullable().optional(),
    effectiveIsRefundable: z.boolean().optional(),
    effectiveRefundDeadlineHours: z.number().int().optional(),
    refundPolicySource: z.enum(["FIELD", "VENUE"]).optional(),
    sportType: z.object({
        name: z.string(),
    }),
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
    venue: z.object({
        name: z.string(),
        address: z.string().optional(),
        city: z.string().optional(),
        district: z.string().optional(),
        province: z.string().optional(),
        postalCode: z.string().optional(),
        isRefundable: z.boolean().optional(),
        refundDeadlineHours: z.number().int().optional(),
    }),
    photos: z.array(z.object({ url: z.string() })).optional(),
    rating: z.number().optional(),
    reviewCount: z.number().optional(),
});

export type FieldResponseSchema = z.infer<typeof fieldResponseSchema>;

export const fieldsListResponseSchema = z.array(fieldResponseSchema);

export const fieldsPaginatedResponseSchema = z.object({
    data: fieldsListResponseSchema,
    meta: z.object({
        total: z.number(),
        page: z.number(),
        limit: z.number(),
        totalPages: z.number(),
    }),
});

export type FieldsPaginatedResponseSchema = z.infer<
    typeof fieldsPaginatedResponseSchema
>;

export const fieldDetailResponseSchema = z.object({
    id: z.string().uuid(),
    name: z.string(),
    pricePerHour: z.number(),
    description: z.string().nullable().optional(),
    sportTypeId: z.string().uuid(),
    isClosed: z.boolean(),
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
    rejectionReason: z.string().nullable().optional(),
    isRefundable: z.boolean().nullable().optional(),
    refundDeadlineHours: z.number().int().nullable().optional(),
    effectiveIsRefundable: z.boolean().optional(),
    effectiveRefundDeadlineHours: z.number().int().optional(),
    refundPolicySource: z.enum(["FIELD", "VENUE"]).optional(),
    sportType: z.object({
        id: z.string(),
        name: z.string(),
    }),
    venue: z.object({
        id: z.string(),
        name: z.string(),
        address: z.string().nullable().optional(),
        city: z.string().nullable().optional(),
        district: z.string().nullable().optional(),
        province: z.string().nullable().optional(),
        postalCode: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        isRefundable: z.boolean().optional(),
        refundDeadlineHours: z.number().int().optional(),
        latitude: z.number().nullable().optional(),
        longitude: z.number().nullable().optional(),
        schedules: z
            .array(
                z.object({
                    id: z.string().optional(),
                    dayOfWeek: z.number(),
                    openTime: z.string(),
                    closeTime: z.string(),
                    openMinute: z.number().int().optional(),
                    closeMinute: z.number().int().optional(),
                })
            )
            .optional(),
    }),
    schedules: z.array(fieldScheduleResponseSchema).optional(),
    pricingRules: z.array(fieldPricingRuleResponseSchema).optional(),
    blocks: z.array(fieldBlockResponseSchema).optional(),
    photos: z.array(z.object({ id: z.string(), url: z.string() })).optional(),
    rating: z.number().optional(),
    reviewCount: z.number().optional(),
    ratingCounts: z.record(z.string(), z.number()).or(z.record(z.number(), z.number())).optional(),
    reviews: z
        .object({
            data: z.array(reviewResponseSchema),
            meta: z.object({
                total: z.number(),
                page: z.number(),
                limit: z.number(),
                totalPages: z.number(),
            }),
        })
        .optional(),
});

export type FieldDetailResponseSchema = z.infer<
    typeof fieldDetailResponseSchema
>;
