import crypto from "crypto";
import prisma from "../db";
import { BookingsService } from "../bookings/bookings.service";
import { config } from "../config/env";
import { UnauthorizedError, ValidationError } from "../utils/errors";
import { logger } from "../utils/logger";

function isSignatureValid(expectedHex: string, receivedHex: string): boolean {
    const expectedBuf = Buffer.from(expectedHex, "utf8");
    const receivedBuf = Buffer.from(receivedHex, "utf8");
    if (expectedBuf.length !== receivedBuf.length) {
        return false;
    }
    return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

interface MidtransNotificationPayload {
    order_id?: unknown;
    status_code?: unknown;
    gross_amount?: unknown;
    signature_key?: unknown;
    transaction_status?: unknown;
    fraud_status?: unknown;
}

export class PaymentsService {
    private bookingsService: BookingsService;

    constructor(bookingsService: BookingsService) {
        this.bookingsService = bookingsService;
    }

    public async handleMidtransNotification(notification: unknown) {
        if (!notification || typeof notification !== "object") {
            throw new ValidationError("Invalid Midtrans notification payload.");
        }

        const payload = notification as MidtransNotificationPayload;
        const orderId = payload.order_id;
        const statusCode = payload.status_code;
        const grossAmount = payload.gross_amount;
        const signatureKey = payload.signature_key;
        const transactionStatus = payload.transaction_status;
        const fraudStatus = payload.fraud_status;

        if (
            !orderId ||
            typeof orderId !== "string" ||
            !statusCode ||
            grossAmount === undefined ||
            grossAmount === null
        ) {
            logger.warn(
                `[Payment Notification] Missing required notification fields for order ${String(orderId)}`
            );
            throw new ValidationError("Missing required Midtrans notification fields.");
        }

        // 1. Mandatory verification of Midtrans SHA-512 signature key (constant-time)
        if (!signatureKey || typeof signatureKey !== "string") {
            logger.warn(
                `[Payment Notification] Missing signature key for order ${orderId}`
            );
            throw new UnauthorizedError("Missing Midtrans signature.");
        }

        const hash = crypto
            .createHash("sha512")
            .update(
                `${orderId}${statusCode}${grossAmount}${config.MIDTRANS_SERVER_KEY}`
            )
            .digest("hex");

        if (!isSignatureValid(hash, signatureKey)) {
            logger.warn(
                `[Payment Notification] Invalid signature for order ${orderId}`
            );
            throw new UnauthorizedError("Invalid Midtrans signature.");
        }

        const booking = await prisma.booking.findUnique({
            where: { id: orderId },
        });
        if (!booking) {
            logger.warn(
                `[Payment Notification] Booking not found for order ${orderId}`
            );
            return;
        }

        // 2. Verify gross amount matches booking total price
        if (Math.round(booking.totalPrice) !== Math.round(Number(grossAmount))) {
            logger.warn(
                `[Payment Notification] Gross amount mismatch for order ${orderId}. Expected ${booking.totalPrice}, received ${grossAmount}`
            );
            throw new UnauthorizedError("Invalid transaction amount.");
        }

        if (transactionStatus === "settlement") {
            await this.bookingsService.updateStatus(
                orderId,
                "CONFIRMED",
                "PAID"
            );
        } else if (transactionStatus === "capture") {
            if (fraudStatus === "accept") {
                await this.bookingsService.updateStatus(
                    orderId,
                    "CONFIRMED",
                    "PAID"
                );
            } else if (fraudStatus === "challenge") {
                logger.warn(
                    `[Payment Notification] Payment challenged for order ${orderId}`
                );
            }
        } else if (
            transactionStatus === "cancel" ||
            transactionStatus === "deny"
        ) {
            await this.bookingsService.updateStatus(
                orderId,
                "CANCELLED",
                "FAILED"
            );
        } else if (transactionStatus === "expire") {
            await this.bookingsService.updateStatus(
                orderId,
                "CANCELLED",
                "EXPIRED"
            );
        } else if (transactionStatus === "pending") {
            await this.bookingsService.updateStatus(
                orderId,
                "PENDING",
                "PENDING"
            );
        }
    }
}
