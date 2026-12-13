export const REFUND_DEADLINE_PRESETS = [6, 12, 24, 48, 72] as const;
export const DEFAULT_REFUND_DEADLINE_HOURS = 24;
export const MIN_REFUND_DEADLINE_HOURS = 1;
export const MAX_REFUND_DEADLINE_HOURS = 720;

export interface EffectiveRefundPolicy {
    isRefundable: boolean;
    refundDeadlineHours: number;
    source: "FIELD" | "VENUE";
}

export function resolveFieldRefundPolicy(
    field?: {
        isRefundable?: boolean | null;
        refundDeadlineHours?: number | null;
        effectiveIsRefundable?: boolean;
        effectiveRefundDeadlineHours?: number;
        refundPolicySource?: "FIELD" | "VENUE";
        venue?: {
            isRefundable?: boolean;
            refundDeadlineHours?: number;
        } | null;
    } | null
): EffectiveRefundPolicy {
    if (!field) {
        return {
            isRefundable: true,
            refundDeadlineHours: DEFAULT_REFUND_DEADLINE_HOURS,
            source: "VENUE",
        };
    }

    if (
        typeof field.effectiveIsRefundable === "boolean" &&
        typeof field.effectiveRefundDeadlineHours === "number" &&
        field.refundPolicySource
    ) {
        return {
            isRefundable: field.effectiveIsRefundable,
            refundDeadlineHours: field.effectiveRefundDeadlineHours,
            source: field.refundPolicySource,
        };
    }

    const venueRefundable = field.venue?.isRefundable ?? true;
    const venueDeadline =
        field.venue?.refundDeadlineHours ?? DEFAULT_REFUND_DEADLINE_HOURS;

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

export function formatRefundDeadlineHours(hours: number): string {
    if (hours >= 24 && hours % 24 === 0) {
        const days = hours / 24;
        return `${days} hari (${hours} jam)`;
    }
    return `${hours} jam`;
}

export function formatRefundPolicyLabel(
    isRefundable: boolean,
    deadlineHours?: number | null
): string {
    if (!isRefundable) {
        return "Tidak dapat direfund (Non-Refundable)";
    }
    const hours = deadlineHours ?? DEFAULT_REFUND_DEADLINE_HOURS;
    return `Refund 100% hingga ${formatRefundDeadlineHours(hours)} sebelum main`;
}

export function formatRefundPolicyShort(
    isRefundable: boolean,
    deadlineHours?: number | null
): string {
    if (!isRefundable) {
        return "Non-Refundable";
    }
    const hours = deadlineHours ?? DEFAULT_REFUND_DEADLINE_HOURS;
    return `Refund (${hours} jam)`;
}
