import test from "node:test";
import assert from "node:assert/strict";
import {
    combineBookingDateAndTime,
    DEFAULT_REFUND_DEADLINE_HOURS,
    getMinutesFromTimeDate,
    hhmmToMinutes,
    minutesToHHMM,
    normalizeFieldRefundPolicyInput,
    resolveEffectiveRefundPolicy,
} from "../src/utils/bookingSchedule";
import { ValidationError } from "../src/utils/errors";

test("hhmmToMinutes and minutesToHHMM convert times accurately", () => {
    assert.equal(hhmmToMinutes("08:00"), 480);
    assert.equal(hhmmToMinutes("23:30"), 1410);
    assert.equal(hhmmToMinutes("24:00"), 1440);
    assert.equal(minutesToHHMM(480), "08:00");
    assert.equal(minutesToHHMM(1440), "24:00");
    assert.throws(() => hhmmToMinutes("invalid"), ValidationError);
});

test("getMinutesFromTimeDate handles 24:00 midnight end boundary", () => {
    const midnight = new Date("1970-01-01T00:00:00.000Z");
    assert.equal(getMinutesFromTimeDate(midnight, false, 0), 0);
    assert.equal(getMinutesFromTimeDate(midnight, true, 1320), 1440);
});

test("combineBookingDateAndTime handles WIB (+07:00) and 24:00 rollover", () => {
    const bookingDate = new Date("2026-12-30T00:00:00.000Z");
    const endMidnight = new Date("1970-01-01T00:00:00.000Z");

    const combinedMorning = combineBookingDateAndTime(
        bookingDate,
        new Date("1970-01-01T08:00:00.000Z"),
        480
    );
    assert.equal(combinedMorning.toISOString(), "2026-12-30T01:00:00.000Z");

    const combinedMidnightEnd = combineBookingDateAndTime(
        bookingDate,
        endMidnight,
        1440
    );
    assert.equal(
        combinedMidnightEnd.toISOString(),
        "2026-12-30T17:00:00.000Z"
    );
});

test("resolveEffectiveRefundPolicy inherits venue defaults or applies field override", () => {
    const inherited = resolveEffectiveRefundPolicy(
        { isRefundable: null, refundDeadlineHours: null },
        { isRefundable: true, refundDeadlineHours: 48 }
    );
    assert.deepEqual(inherited, {
        isRefundable: true,
        refundDeadlineHours: 48,
        source: "VENUE",
    });

    const overridden = resolveEffectiveRefundPolicy(
        { isRefundable: false, refundDeadlineHours: null },
        { isRefundable: true, refundDeadlineHours: 48 }
    );
    assert.deepEqual(overridden, {
        isRefundable: false,
        refundDeadlineHours: 48,
        source: "FIELD",
    });

    const fallback = resolveEffectiveRefundPolicy({}, null);
    assert.equal(fallback.isRefundable, true);
    assert.equal(fallback.refundDeadlineHours, DEFAULT_REFUND_DEADLINE_HOURS);
});

test("normalizeFieldRefundPolicyInput validates refundable deadline requirement", () => {
    assert.deepEqual(normalizeFieldRefundPolicyInput({ isRefundable: null }), {
        isRefundable: null,
        refundDeadlineHours: null,
    });

    assert.throws(
        () =>
            normalizeFieldRefundPolicyInput({
                isRefundable: true,
                refundDeadlineHours: null,
            }),
        ValidationError
    );

    assert.deepEqual(
        normalizeFieldRefundPolicyInput({
            isRefundable: true,
            refundDeadlineHours: 12,
        }),
        { isRefundable: true, refundDeadlineHours: 12 }
    );
});
