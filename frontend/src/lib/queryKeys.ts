export const queryKeys = {
    auth: {
        profile: () => ["profile-me"] as const,
    },
    sportTypes: {
        all: () => ["sport-types-all"] as const,
        list: (params: {
            page: number;
            limit: number;
            search?: string;
            sortBy?: string;
            sortOrder?: "asc" | "desc";
        }) => ["sport-types", params] as const,
        _def: ["sport-types"] as const,
    },
    venues: {
        list: (params: {
            page: number;
            limit: number;
            search?: string;
            status?: string;
            sportTypeId?: string;
            sortBy?: string;
            sortOrder?: "asc" | "desc";
        }) => ["venues", params] as const,
        detail: (id: string) => ["venue", id] as const,
        publicList: () => ["public-venues"] as const,
        publicDetail: (id: string) => ["public-venue", id] as const,
        _def: ["venues"] as const,
    },
    fields: {
        list: (params: {
            page: number;
            limit: number;
            search?: string;
            status?: string;
            isClosed?: string | boolean;
            sportTypeId?: string;
            minPrice?: number;
            maxPrice?: number;
            sortBy?: string;
            sortOrder?: "asc" | "desc";
        }) => ["fields", params] as const,
        detail: (
            id: string,
            page?: number,
            limit?: number,
            ratings?: number[] | undefined
        ) => ["field", id, { page, limit, ratings }] as const,
        _def: ["fields"] as const,
    },
    users: {
        all: () => ["users-all"] as const,
        list: (params: {
            page: number;
            limit: number;
            search?: string;
            role?: string;
            isVerified?: string;
            sortBy?: string;
            sortOrder?: "asc" | "desc";
        }) => ["users", params] as const,
        _def: ["users"] as const,
    },
    bookings: {
        list: (params: {
            page: number;
            limit: number;
            search?: string;
            status?: string;
            paymentStatus?: string;
            sortBy?: string;
            sortOrder?: "asc" | "desc";
        }) => ["bookings", params] as const,
        detail: (id: string) => ["booking", id] as const,
        availability: (
            fieldId: string,
            date: string,
            excludeBookingId?: string,
            includeMeta?: boolean
        ) =>
            [
                "field-availability",
                fieldId,
                date,
                excludeBookingId ?? null,
                includeMeta ?? false,
            ] as const,
        renterReschedules: (params?: {
            page?: number;
            limit?: number;
            status?: string;
            search?: string;
        }) => ["renter-reschedules", params ?? {}] as const,
        adminRefunds: (params?: {
            page?: number;
            limit?: number;
            status?: string;
            search?: string;
        }) => ["admin-refunds", params ?? {}] as const,
        _def: ["bookings"] as const,
    },
    dashboard: {
        adminStats: () => ["admin-stats"] as const,
        renterStats: () => ["renter-stats"] as const,
        revenue: (params?: { period?: string; venueId?: string }) =>
            ["renter-revenue", params ?? {}] as const,
    },
    reviews: {
        byField: (
            fieldId: string,
            page: number,
            limit: number,
            ratings?: number[]
        ) => ["reviews", fieldId, { page, limit, ratings }] as const,
        _def: ["reviews"] as const,
    },
    reports: {
        all: (params?: any) => ["reports-all", params] as const,
        my: () => ["reports-my"] as const,
        detail: (id: string) => ["report", id] as const,
        _def: ["reports"] as const,
    },
};
