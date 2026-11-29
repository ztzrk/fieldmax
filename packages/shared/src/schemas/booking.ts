import { z } from "zod";
import { fieldResponseSchema } from "./field.js";
import { csvEnumArray } from "./pagination.js";

export const BookingStatus = {
    PENDING: "PENDING",
    CONFIRMED: "CONFIRMED",
    CANCELLED: "CANCELLED",
    COMPLETED: "COMPLETED",
    NO_SHOW: "NO_SHOW",
} as const;

export type BookingStatusType = (typeof BookingStatus)[keyof typeof BookingStatus];

export const PaymentStatus = {
    PENDING: "PENDING",
    PAID: "PAID",
    EXPIRED: "EXPIRED",
    FAILED: "FAILED",
} as const;

export type PaymentStatusType = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const RescheduleStatus = {
    PENDING: "PENDING",
    APPROVED: "APPROVED",
    REJECTED: "REJECTED",
    CANCELLED: "CANCELLED",
    EXPIRED: "EXPIRED",
} as const;

export type RescheduleStatusType =
    (typeof RescheduleStatus)[keyof typeof RescheduleStatus];

export const createBookingSchema = z.object({
    fieldId: z.string().uuid("Invalid Field ID"),
    bookingDate: z
        .string()
        .date()
        .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format must be YYYY-MM-DD")),
    startTime: z.string().min(1, "Start time is required"),
    duration: z.coerce
        .number()
        .min(1, "Duration must be at least 1 hour")
        .max(24, "Duration cannot exceed 24 hours")
        .optional()
        .default(1),
});

export type CreateBooking = z.infer<typeof createBookingSchema>;
export const bookingFormSchema = createBookingSchema;
export type BookingFormSchema = CreateBooking;

export const bookingQuerySchema = z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().optional(),
    take: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().optional(),
    status: csvEnumArray([
        "PENDING",
        "CONFIRMED",
        "CANCELLED",
        "COMPLETED",
        "NO_SHOW",
    ]),
    paymentStatus: csvEnumArray(["PENDING", "PAID", "EXPIRED", "FAILED"]),
    sortBy: z.string().optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
});

export type BookingQuerySchema = z.infer<typeof bookingQuerySchema>;

export const cancelBookingSchema = z.object({
    reason: z.string().optional(),
});

export type CancelBooking = z.infer<typeof cancelBookingSchema>;

export const rescheduleBookingSchema = z.object({
    bookingDate: z
        .string()
        .date()
        .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format must be YYYY-MM-DD")),
    startTime: z.string().min(1, "Start time is required"),
    reason: z.string().max(500, "Alasan maksimal 500 karakter").optional(),
});

export type RescheduleBooking = z.infer<typeof rescheduleBookingSchema>;

export const rejectRescheduleSchema = z.object({
    rejectionReason: z
        .string()
        .trim()
        .min(1, "Alasan penolakan wajib diisi")
        .max(500, "Alasan penolakan maksimal 500 karakter"),
});

export type RejectReschedule = z.infer<typeof rejectRescheduleSchema>;

export const rescheduleQuerySchema = z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    status: csvEnumArray([
        "PENDING",
        "APPROVED",
        "REJECTED",
        "CANCELLED",
        "EXPIRED",
    ]),
    search: z.string().optional(),
});

export type RescheduleQuerySchema = z.infer<typeof rescheduleQuerySchema>;

export const priceBreakdownItemSchema = z.object({
    startTime: z.string(),
    endTime: z.string(),
    startMinute: z.number().int(),
    endMinute: z.number().int(),
    pricePerHour: z.number(),
    tierName: z.string().nullable().optional(),
});

export type PriceBreakdownItem = z.infer<typeof priceBreakdownItemSchema>;

export const rescheduleRequestResponseSchema = z.object({
    id: z.string().uuid(),
    bookingId: z.string().uuid(),
    requestedById: z.string().uuid(),
    reviewedById: z.string().uuid().nullable().optional(),
    oldBookingDate: z.string(),
    oldStartTime: z.string(),
    oldEndTime: z.string(),
    oldStartMinute: z.number().int().optional(),
    oldEndMinute: z.number().int().optional(),
    newBookingDate: z.string(),
    newStartTime: z.string(),
    newEndTime: z.string(),
    newStartMinute: z.number().int().optional(),
    newEndMinute: z.number().int().optional(),
    newTotalPrice: z.number().nullable().optional(),
    newPriceBreakdown: z.array(priceBreakdownItemSchema).nullable().optional(),
    reason: z.string().nullable().optional(),
    rejectionReason: z.string().nullable().optional(),
    status: z.enum([
        "PENDING",
        "APPROVED",
        "REJECTED",
        "CANCELLED",
        "EXPIRED",
    ]),
    reviewedAt: z.string().nullable().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
});

export type RescheduleRequestResponseSchema = z.infer<
    typeof rescheduleRequestResponseSchema
>;

export const bookingResponseSchema = z.object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    fieldId: z.string().uuid(),
    bookingDate: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    startMinute: z.number().int().optional(),
    endMinute: z.number().int().optional(),
    totalPrice: z.number(),
    priceBreakdown: z.array(priceBreakdownItemSchema).nullable().optional(),
    status: z.enum([
        "PENDING",
        "CONFIRMED",
        "CANCELLED",
        "COMPLETED",
        "NO_SHOW",
    ]),
    checkedInAt: z.string().nullable().optional(),
    rescheduleCount: z.number().optional(),
    lastRescheduledAt: z.string().nullable().optional(),
    rescheduleRequests: z.array(rescheduleRequestResponseSchema).optional(),
    snapToken: z.string().nullable().optional(),
    paymentStatus: z.enum(["PENDING", "PAID", "EXPIRED", "FAILED"]).optional(),
    payment: z
        .object({
            id: z.string().uuid().optional(),
            status: z.enum(["PENDING", "PAID", "EXPIRED", "FAILED"]),
            amount: z.number().optional(),
            paymentMethod: z.string().nullable().optional(),
            snapToken: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
    createdAt: z.string(),
    field: fieldResponseSchema,
    review: z
        .object({
            id: z.string(),
            rating: z.number(),
        })
        .optional()
        .nullable(),
    user: z
        .object({
            id: z.string(),
            fullName: z.string(),
            email: z.string(),
        })
        .optional(),
});

export type BookingResponseSchema = z.infer<typeof bookingResponseSchema>;

export const bookingsResponseSchema = z.object({
    data: z.array(bookingResponseSchema),
    message: z.string().optional(),
});

export const bookingsPaginatedResponseSchema = z.object({
    data: z.array(bookingResponseSchema),
    meta: z.object({
        total: z.number(),
        page: z.number(),
        limit: z.number(),
        totalPages: z.number(),
    }),
});

export type BookingsPaginatedResponseSchema = z.infer<
    typeof bookingsPaginatedResponseSchema
>;
