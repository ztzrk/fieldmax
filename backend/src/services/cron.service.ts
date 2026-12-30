import cron from "node-cron";
import prisma from "../db";
import { logger } from "../utils/logger";
import { combineBookingDateAndTime } from "../utils/bookingSchedule";

export class CronService {
    public static init() {
        // Run every 15 minutes
        cron.schedule("*/15 * * * *", async () => {
            try {
                const now = new Date();

                // 1. Auto-complete checked-in or mark no-show for past confirmed bookings
                const confirmedBookings = await prisma.booking.findMany({
                    where: {
                        status: "CONFIRMED",
                        bookingDate: {
                            lte: now,
                        },
                    },
                    select: {
                        id: true,
                        bookingDate: true,
                        endTime: true,
                        endMinute: true,
                        checkedInAt: true,
                    },
                });

                const completedBookingIds: string[] = [];
                const noShowBookingIds: string[] = [];

                for (const booking of confirmedBookings) {
                    const endDateTime = combineBookingDateAndTime(
                        booking.bookingDate,
                        booking.endTime,
                        booking.endMinute > 0 ? booking.endMinute : undefined
                    );

                    if (endDateTime <= now) {
                        if (booking.checkedInAt) {
                            completedBookingIds.push(booking.id);
                        } else {
                            noShowBookingIds.push(booking.id);
                        }
                    }
                }

                if (completedBookingIds.length > 0) {
                    const result = await prisma.booking.updateMany({
                        where: {
                            id: { in: completedBookingIds },
                        },
                        data: {
                            status: "COMPLETED",
                        },
                    });
                    logger.info(
                        `[Cron] Auto-completed ${result.count} checked-in bookings.`,
                    );
                }

                if (noShowBookingIds.length > 0) {
                    const result = await prisma.booking.updateMany({
                        where: {
                            id: { in: noShowBookingIds },
                        },
                        data: {
                            status: "NO_SHOW",
                        },
                    });
                    logger.info(
                        `[Cron] Auto-marked ${result.count} bookings as NO_SHOW.`,
                    );
                }

                // 2. Auto-cancel stale pending bookings older than 30 minutes
                const thirtyMinutesAgo = new Date(
                    now.getTime() - 30 * 60 * 1000,
                );
                const { cancelledCount, expiredPaymentCount } =
                    await prisma.$transaction(async (tx) => {
                        const paymentUpdate = await tx.payment.updateMany({
                            where: {
                                status: "PENDING",
                                booking: {
                                    is: {
                                        status: "PENDING",
                                        createdAt: { lt: thirtyMinutesAgo },
                                    },
                                },
                            },
                            data: { status: "EXPIRED" },
                        });

                        const bookingUpdate = await tx.booking.updateMany({
                            where: {
                                status: "PENDING",
                                createdAt: { lt: thirtyMinutesAgo },
                            },
                            data: { status: "CANCELLED" },
                        });

                        return {
                            cancelledCount: bookingUpdate.count,
                            expiredPaymentCount: paymentUpdate.count,
                        };
                    });

                if (cancelledCount > 0) {
                    logger.info(
                        `[Cron] Expired ${cancelledCount} stale pending bookings and ${expiredPaymentCount} payments.`,
                    );
                }

                // 3. Auto-prune expired sessions, verification tokens, and password reset tokens
                const [prunedSessions, prunedVerificationTokens, prunedResetTokens] =
                    await Promise.all([
                        prisma.session.deleteMany({
                            where: { expiresAt: { lt: now } },
                        }),
                        prisma.verificationToken.deleteMany({
                            where: { expires: { lt: now } },
                        }),
                        prisma.resetToken.deleteMany({
                            where: { expires: { lt: now } },
                        }),
                    ]);
                if (
                    prunedSessions.count > 0 ||
                    prunedVerificationTokens.count > 0 ||
                    prunedResetTokens.count > 0
                ) {
                    logger.info(
                        `[Cron] Pruned ${prunedSessions.count} sessions, ${prunedVerificationTokens.count} verification tokens, and ${prunedResetTokens.count} reset tokens.`
                    );
                }

                // 4. Auto-expire pending reschedule requests once the old booking start time has passed
                const pendingReschedules =
                    await prisma.rescheduleRequest.findMany({
                        where: {
                            status: "PENDING",
                            oldBookingDate: { lte: now },
                        },
                        select: {
                            id: true,
                            oldBookingDate: true,
                            oldStartTime: true,
                        },
                    });

                const expiredRescheduleIds = pendingReschedules
                    .filter(
                        (req) =>
                            combineBookingDateAndTime(
                                req.oldBookingDate,
                                req.oldStartTime
                            ) <= now
                    )
                    .map((req) => req.id);

                if (expiredRescheduleIds.length > 0) {
                    const expiredResult =
                        await prisma.rescheduleRequest.updateMany({
                            where: {
                                id: { in: expiredRescheduleIds },
                                status: "PENDING",
                            },
                            data: { status: "EXPIRED" },
                        });
                    logger.info(
                        `[Cron] Expired ${expiredResult.count} stale reschedule requests.`
                    );
                }
            } catch (error) {
                logger.error("Error running booking cron jobs: " + error);
            }
        });
    }
}
