import prisma from "../db";
import { ValidationError } from "./errors";

export const MAX_RESCHEDULES_PER_BOOKING = 1;
export const MIN_RESCHEDULE_LEAD_HOURS = 24;
export const DEFAULT_REFUND_DEADLINE_HOURS = 24;
export const MIN_REFUND_DEADLINE_HOURS = 1;
export const MAX_REFUND_DEADLINE_HOURS = 720;

export interface EffectiveRefundPolicy {
    isRefundable: boolean;
    refundDeadlineHours: number;
    source: "FIELD" | "VENUE";
}

export function resolveEffectiveRefundPolicy(
    field: {
        isRefundable?: boolean | null;
        refundDeadlineHours?: number | null;
    },
    venue?: {
        isRefundable?: boolean | null;
        refundDeadlineHours?: number | null;
    } | null
): EffectiveRefundPolicy {
    const venueRefundable = venue?.isRefundable ?? true;
    const venueDeadline =
        venue?.refundDeadlineHours ?? DEFAULT_REFUND_DEADLINE_HOURS;

    if (field.isRefundable === null || field.isRefundable === undefined) {
        return {
            isRefundable: venueRefundable,
            refundDeadlineHours: venueDeadline,
            source: "VENUE",
        };
    }

    return {
        isRefundable: field.isRefundable,
        refundDeadlineHours: field.refundDeadlineHours ?? venueDeadline,
        source: "FIELD",
    };
}

export function normalizeFieldRefundPolicyInput(data: {
    isRefundable?: boolean | null;
    refundDeadlineHours?: number | null;
}): {
    isRefundable?: boolean | null;
    refundDeadlineHours?: number | null;
} {
    if (
        data.isRefundable === undefined &&
        data.refundDeadlineHours === undefined
    ) {
        return {};
    }

    if (data.isRefundable === null) {
        return {
            isRefundable: null,
            refundDeadlineHours: null,
        };
    }

    if (data.isRefundable === false) {
        return {
            isRefundable: false,
            refundDeadlineHours: data.refundDeadlineHours ?? null,
        };
    }

    if (data.isRefundable === true) {
        if (
            data.refundDeadlineHours === null ||
            data.refundDeadlineHours === undefined
        ) {
            throw new ValidationError(
                "Batas waktu refund wajib diisi (1–720 jam) jika lapangan diatur refundable."
            );
        }
        return {
            isRefundable: true,
            refundDeadlineHours: data.refundDeadlineHours,
        };
    }

    return {
        refundDeadlineHours: data.refundDeadlineHours,
    };
}

export interface PriceBreakdownItem {
    startTime: string;
    endTime: string;
    startMinute: number;
    endMinute: number;
    pricePerHour: number;
    tierName: string | null;
}

export function hhmmToMinutes(timeStr: string): number {
    const parts = timeStr.trim().split(":");
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] || "0", 10);
    if (Number.isNaN(h) || Number.isNaN(m)) {
        throw new ValidationError("Format waktu tidak valid.");
    }
    return h * 60 + m;
}

export function minutesToHHMM(minutes: number): string {
    const h = Math.floor(minutes / 60)
        .toString()
        .padStart(2, "0");
    const m = (minutes % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
}

export function minutesToPrismaTime(minutes: number): Date {
    const normalized = minutes >= 1440 ? 0 : minutes;
    const h = Math.floor(normalized / 60)
        .toString()
        .padStart(2, "0");
    const m = (normalized % 60).toString().padStart(2, "0");
    return new Date(`1970-01-01T${h}:${m}:00.000Z`);
}

export function getMinutesFromTimeDate(
    time: Date,
    isEndTime = false,
    startMinuteRef = 0
): number {
    const mins = time.getUTCHours() * 60 + time.getUTCMinutes();
    if (isEndTime && mins === 0 && startMinuteRef >= 0) {
        return 1440;
    }
    return mins;
}

/**
 * Combines a Prisma @db.Date value and either a minute offset (0-1440) or a
 * Prisma @db.Time(6) value into a UTC Date representing WIB (Asia/Jakarta, +07:00).
 */
export function combineBookingDateAndTime(
    bookingDate: Date,
    time: Date,
    minuteOverride?: number
): Date {
    const dateStr = bookingDate.toISOString().split("T")[0];
    if (minuteOverride !== undefined && minuteOverride > 0) {
        if (minuteOverride >= 1440) {
            const base = new Date(`${dateStr}T00:00:00.000+07:00`);
            return new Date(base.getTime() + minuteOverride * 60 * 1000);
        }
        const hhmm = minutesToHHMM(minuteOverride);
        return new Date(`${dateStr}T${hhmm}:00.000+07:00`);
    }
    const hours = time.getUTCHours().toString().padStart(2, "0");
    const minutes = time.getUTCMinutes().toString().padStart(2, "0");
    return new Date(`${dateStr}T${hours}:${minutes}:00.000+07:00`);
}

/**
 * Formats a Prisma @db.Time(6) Date or minute count into HH:mm.
 */
export function formatPrismaTimeHM(time: Date, minuteOverride?: number): string {
    if (minuteOverride !== undefined && minuteOverride > 0) {
        return minutesToHHMM(minuteOverride);
    }
    const hours = time.getUTCHours().toString().padStart(2, "0");
    const minutes = time.getUTCMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
}

export interface EffectiveDaySchedule {
    source: "FIELD" | "VENUE" | "NONE";
    closed: boolean;
    openMinute: number;
    closeMinute: number;
}

/**
 * Resolves the effective operational schedule for a field on a given dayOfWeek (0-6).
 * If the field has any FieldSchedule overrides, those take precedence over VenueSchedule.
 * If neither has schedules configured, the field is treated as closed.
 */
export async function resolveEffectiveDaySchedule(
    fieldId: string,
    venueId: string,
    dayOfWeek: number
): Promise<EffectiveDaySchedule> {
    const fieldScheduleCount = await prisma.fieldSchedule.count({
        where: { fieldId },
    });

    if (fieldScheduleCount > 0) {
        const fieldSchedule = await prisma.fieldSchedule.findFirst({
            where: { fieldId, dayOfWeek },
        });
        if (!fieldSchedule) {
            return {
                source: "FIELD",
                closed: true,
                openMinute: 0,
                closeMinute: 0,
            };
        }
        return {
            source: "FIELD",
            closed: false,
            openMinute: fieldSchedule.openMinute,
            closeMinute: fieldSchedule.closeMinute,
        };
    }

    const venueSchedule = await prisma.venueSchedule.findFirst({
        where: { venueId, dayOfWeek },
    });

    if (!venueSchedule) {
        return {
            source: "NONE",
            closed: true,
            openMinute: 0,
            closeMinute: 0,
        };
    }

    const openMinute =
        venueSchedule.openMinute ||
        getMinutesFromTimeDate(venueSchedule.openTime, false);
    const closeMinute =
        venueSchedule.closeMinute ||
        getMinutesFromTimeDate(venueSchedule.closeTime, true, openMinute);

    return {
        source: "VENUE",
        closed: false,
        openMinute,
        closeMinute,
    };
}

/**
 * Calculates total price and hourly breakdown using active FieldPricingRules,
 * falling back to field.pricePerHour for hours not matched by any rule.
 */
export async function calculateSlotPricing(
    fieldId: string,
    fallbackPricePerHour: number,
    dayOfWeek: number,
    startMinute: number,
    durationHours: number
): Promise<{ totalPrice: number; breakdown: PriceBreakdownItem[] }> {
    const rules = await prisma.fieldPricingRule.findMany({
        where: { fieldId, isActive: true },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    });

    const breakdown: PriceBreakdownItem[] = [];
    let totalPrice = 0;

    for (let i = 0; i < durationHours; i++) {
        const slotStart = startMinute + i * 60;
        const slotEnd = slotStart + 60;

        const matchedRule = rules.find(
            (rule) =>
                rule.daysOfWeek.includes(dayOfWeek) &&
                rule.startMinute <= slotStart &&
                rule.endMinute >= slotEnd
        );

        const slotPrice = matchedRule
            ? matchedRule.pricePerHour
            : fallbackPricePerHour;

        totalPrice += slotPrice;
        breakdown.push({
            startTime: minutesToHHMM(slotStart),
            endTime: minutesToHHMM(slotEnd),
            startMinute: slotStart,
            endMinute: slotEnd,
            pricePerHour: slotPrice,
            tierName: matchedRule ? matchedRule.name : null,
        });
    }

    return { totalPrice, breakdown };
}

/**
 * Validates that a requested booking date, startTime, and duration fall in the
 * future (WIB), do not cross midnight (max 24:00), and satisfy the field's effective schedule.
 */
export async function validateBookingSlot(
    fieldId: string,
    venueId: string,
    bookingDateStrInput: string,
    startTimeInput: string,
    durationHours: number
): Promise<{
    bookingDate: Date;
    startTime: Date;
    endTime: Date;
    startMinute: number;
    endMinute: number;
    dayOfWeek: number;
}> {
    if (
        !Number.isInteger(durationHours) ||
        durationHours < 1 ||
        durationHours > 12
    ) {
        throw new ValidationError(
            "Durasi sewa harus bilangan bulat antara 1 hingga 12 jam."
        );
    }

    const bookingDateOnlyStr = bookingDateStrInput.split("T")[0];
    const todayStr = new Date(Date.now() + 7 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

    if (bookingDateOnlyStr < todayStr) {
        throw new ValidationError("Tidak dapat memesan tanggal di masa lampau.");
    }

    const startMinute = hhmmToMinutes(startTimeInput);
    const endMinute = startMinute + durationHours * 60;

    if (bookingDateOnlyStr === todayStr) {
        const currentHourMin = new Date(Date.now() + 7 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[1]
            .substring(0, 5);
        const startHourMin = minutesToHHMM(startMinute);

        if (startHourMin <= currentHourMin) {
            throw new ValidationError(
                "Tidak dapat memesan slot waktu yang sudah terlewat untuk hari ini."
            );
        }
    }

    if (endMinute > 1440) {
        throw new ValidationError(
            "Pemesanan tidak dapat melintasi tengah malam (maksimal pukul 24:00)."
        );
    }

    const targetBookingDate = new Date(bookingDateOnlyStr);
    const dayOfWeek = targetBookingDate.getUTCDay();

    const effectiveSchedule = await resolveEffectiveDaySchedule(
        fieldId,
        venueId,
        dayOfWeek
    );

    if (effectiveSchedule.closed) {
        throw new ValidationError("Lapangan tutup pada hari ini.");
    }

    if (
        startMinute < effectiveSchedule.openMinute ||
        endMinute > effectiveSchedule.closeMinute
    ) {
        throw new ValidationError(
            `Waktu sewa di luar jam operasional lapangan (${minutesToHHMM(effectiveSchedule.openMinute)} - ${minutesToHHMM(effectiveSchedule.closeMinute)}).`
        );
    }

    return {
        bookingDate: targetBookingDate,
        startTime: minutesToPrismaTime(startMinute),
        endTime: minutesToPrismaTime(endMinute),
        startMinute,
        endMinute,
        dayOfWeek,
    };
}
