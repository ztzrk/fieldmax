import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import prisma from "../src/db";
import { config } from "../src/config/env";
import { PaymentsService } from "../src/payments/payments.service";
import type { BookingsService } from "../src/bookings/bookings.service";
import { UnauthorizedError, ValidationError } from "../src/utils/errors";

const originalFindUnique = prisma.booking.findUnique.bind(prisma.booking);

afterEach(() => {
    prisma.booking.findUnique = originalFindUnique;
});

function signPayload(
    orderId: string,
    statusCode: string,
    grossAmount: string
): string {
    return crypto
        .createHash("sha512")
        .update(
            `${orderId}${statusCode}${grossAmount}${config.MIDTRANS_SERVER_KEY}`
        )
        .digest("hex");
}

function createMockBookingsService() {
    const calls: Array<{
        orderId: string;
        bookingStatus: string;
        paymentStatus: string;
    }> = [];
    const mock = {
        updateStatus: async (
            orderId: string,
            bookingStatus: string,
            paymentStatus: string
        ) => {
            calls.push({ orderId, bookingStatus, paymentStatus });
        },
    } as unknown as BookingsService;
    return { mock, calls };
}

test("PaymentsService rejects non-object or missing-field payloads", async () => {
    const { mock } = createMockBookingsService();
    const service = new PaymentsService(mock);

    await assert.rejects(
        () => service.handleMidtransNotification(null),
        ValidationError
    );

    await assert.rejects(
        () => service.handleMidtransNotification({ order_id: "abc" }),
        ValidationError
    );
});

test("PaymentsService rejects missing, malformed, or wrong-length signatures", async () => {
    const { mock } = createMockBookingsService();
    const service = new PaymentsService(mock);

    await assert.rejects(
        () =>
            service.handleMidtransNotification({
                order_id: "order-1",
                status_code: "200",
                gross_amount: "100000.00",
                transaction_status: "settlement",
            }),
        UnauthorizedError
    );

    await assert.rejects(
        () =>
            service.handleMidtransNotification({
                order_id: "order-1",
                status_code: "200",
                gross_amount: "100000.00",
                signature_key: "short-invalid-sig",
                transaction_status: "settlement",
            }),
        UnauthorizedError
    );
});

test("PaymentsService rejects gross_amount mismatch even with valid signature", async () => {
    const { mock } = createMockBookingsService();
    const service = new PaymentsService(mock);

    prisma.booking.findUnique = (async () => ({
        id: "order-mismatch",
        totalPrice: 150000,
    })) as unknown as typeof prisma.booking.findUnique;

    const sig = signPayload("order-mismatch", "200", "100000.00");

    await assert.rejects(
        () =>
            service.handleMidtransNotification({
                order_id: "order-mismatch",
                status_code: "200",
                gross_amount: "100000.00",
                signature_key: sig,
                transaction_status: "settlement",
            }),
        UnauthorizedError
    );
});

test("PaymentsService updates booking status on valid settlement, expire, and cancel", async () => {
    const { mock, calls } = createMockBookingsService();
    const service = new PaymentsService(mock);

    prisma.booking.findUnique = (async () => ({
        id: "order-ok",
        totalPrice: 120000,
    })) as unknown as typeof prisma.booking.findUnique;

    const sig = signPayload("order-ok", "200", "120000.00");

    await service.handleMidtransNotification({
        order_id: "order-ok",
        status_code: "200",
        gross_amount: "120000.00",
        signature_key: sig,
        transaction_status: "settlement",
    });

    await service.handleMidtransNotification({
        order_id: "order-ok",
        status_code: "200",
        gross_amount: "120000.00",
        signature_key: sig,
        transaction_status: "expire",
    });

    await service.handleMidtransNotification({
        order_id: "order-ok",
        status_code: "200",
        gross_amount: "120000.00",
        signature_key: sig,
        transaction_status: "cancel",
    });

    assert.deepEqual(calls, [
        {
            orderId: "order-ok",
            bookingStatus: "CONFIRMED",
            paymentStatus: "PAID",
        },
        {
            orderId: "order-ok",
            bookingStatus: "CANCELLED",
            paymentStatus: "EXPIRED",
        },
        {
            orderId: "order-ok",
            bookingStatus: "CANCELLED",
            paymentStatus: "FAILED",
        },
    ]);
});
