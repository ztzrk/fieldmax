import prisma from "../db";
import { ValidationError } from "./errors";

export const MAX_RESCHEDULES_PER_BOOKING = 1;
export const MIN_RESCHEDULE_LEAD_HOURS = 24;

/**
 * Combines a Prisma @db.Date value and a Prisma @db.Time(6) value into a
 * UTC Date representing that wall-clock date & time in WIB (Asia/Jakarta, +07:00).
 */
export function combineBookingDateAndTime(bookingDate: Date, time: Date): Date {
    const dateStr = bookingDate.toISOString().split("T")[0];
    const hours = time.getUTCHours().toString().padStart(2, "0");
    const minutes = time.getUTCMinutes().toString().padStart(2, "0");
    return new Date(`${dateStr}T${hours}:${minutes}:00.000+07:00`);
}

/**
 * Formats a Prisma @db.Time(6) Date into HH:mm.
 */
export function formatPrismaTimeHM(time: Date): string {
    const hours = time.getUTCHours().toString().padStart(2, "0");
    const minutes = time.getUTCMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
}

/**
 * Validates that a requested booking date, startTime, and duration fall in the
 * future (WIB), do not cross midnight, and satisfy the venue's operational schedule.
 * Returns normalized Date objects for bookingDate, startTime, and endTime.
 */
export async function validateBookingSlot(
    venueId: string,
    bookingDateStrInput: string,
    startTimeInput: string,
    durationHours: number
): Promise<{ bookingDate: Date; startTime: Date; endTime: Date }> {
    if (durationHours < 1 || durationHours > 12) {
        throw new ValidationError("Durasi sewa harus antara 1 hingga 12 jam.");
    }

    const bookingDateOnlyStr = bookingDateStrInput.split("T")[0];
    const todayStr = new Date(Date.now() + 7 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

    if (bookingDateOnlyStr < todayStr) {
        throw new ValidationError("Tidak dapat memesan tanggal di masa lampau.");
    }

    const startHour = parseInt(startTimeInput.split(":")[0], 10);
    const startMinute = parseInt(startTimeInput.split(":")[1] || "0", 10);

    if (Number.isNaN(startHour) || Number.isNaN(startMinute)) {
        throw new ValidationError("Format jam mulai tidak valid.");
    }

    if (bookingDateOnlyStr === todayStr) {
        const currentHourMin = new Date(Date.now() + 7 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[1]
            .substring(0, 5);
        const startHourMin = `${startHour.toString().padStart(2, "0")}:${startMinute.toString().padStart(2, "0")}`;

        if (startHourMin <= currentHourMin) {
            throw new ValidationError(
                "Tidak dapat memesan slot waktu yang sudah terlewat untuk hari ini."
            );
        }
    }

    if (startHour + durationHours > 24) {
        throw new ValidationError(
            "Pemesanan tidak dapat melintasi tengah malam (maksimal pukul 24:00)."
        );
    }

    const targetBookingDate = new Date(bookingDateOnlyStr);
    const dayOfWeek = targetBookingDate.getUTCDay();

    const schedule = await prisma.venueSchedule.findFirst({
        where: {
            venueId,
            dayOfWeek,
        },
    });

    if (!schedule) {
        const totalSchedules = await prisma.venueSchedule.count({
            where: { venueId },
        });
        if (totalSchedules > 0) {
            throw new ValidationError("Venue tutup pada hari ini.");
        }
    } else {
        const openH = schedule.openTime.getUTCHours();
        const openM = schedule.openTime.getUTCMinutes();
        const closeH = schedule.closeTime.getUTCHours();
        const closeM = schedule.closeTime.getUTCMinutes();

        const openMinutes = openH * 60 + openM;
        const closeMinutes = closeH * 60 + closeM;

        const startMinutes = startHour * 60 + startMinute;
        const endMinutes = startMinutes + durationHours * 60;

        if (startMinutes < openMinutes || endMinutes > closeMinutes) {
            const formatHM = (h: number, m: number) =>
                `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
            throw new ValidationError(
                `Waktu sewa di luar jam operasional venue (${formatHM(openH, openM)} - ${formatHM(closeH, closeM)}).`
            );
        }
    }

    const timePart =
        startTimeInput.length === 5 ? `${startTimeInput}:00` : startTimeInput;
    const startTime = new Date(`1970-01-01T${timePart}.000Z`);
    const endTime = new Date(
        startTime.getTime() + durationHours * 60 * 60 * 1000
    );

    return {
        bookingDate: targetBookingDate,
        startTime,
        endTime,
    };
}
