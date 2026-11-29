"use client";

import { Suspense } from "react";
import { columns } from "./components/columns";
import { BookingResponseSchema } from "@/lib/schema/booking.schema";
import {
    useGetBookings,
    useRenterRescheduleRequests,
} from "@/hooks/useBookings";
import { useTableQueryState } from "@/hooks/useTableQueryState";
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { AlertCircle, CalendarClock, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageWrapper } from "@/components/shared/pages/AdminPageWrapper";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable } from "@/components/shared/DataTable";
import { DataTableFacetedFilter } from "@/components/shared/DataTableFacetedFilter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckInScannerDialog } from "./components/CheckInScannerDialog";
import { RescheduleRequestsPanel } from "./components/RescheduleRequestsPanel";
import {
    BOOKING_COLUMN_LABELS,
    BOOKING_STATUS_OPTIONS,
    PAYMENT_STATUS_OPTIONS,
} from "@/lib/table-filter-options";

const RENTER_BOOKING_FILTER_KEYS = ["status", "paymentStatus"] as const;

function RenterBookingsContent() {
    const {
        pagination,
        setPagination,
        sorting,
        setSorting,
        searchInput,
        setSearchInput,
        debouncedSearch,
        filters,
        setFilter,
        resetAll,
        hasActiveFilters,
        buildChips,
    } = useTableQueryState({
        filterKeys: RENTER_BOOKING_FILTER_KEYS,
    });

    const {
        data: bookingsData,
        isLoading,
        isFetching,
        isError,
    } = useGetBookings(
        pagination.pageIndex + 1,
        pagination.pageSize,
        debouncedSearch || undefined,
        sorting.length > 0 ? sorting[0].id : undefined,
        sorting.length > 0 ? (sorting[0].desc ? "desc" : "asc") : undefined,
        filters.status,
        filters.paymentStatus
    );

    const { data: pendingReschedulesData } = useRenterRescheduleRequests({
        page: 1,
        limit: 1,
        status: "PENDING",
    });

    if (isLoading && !bookingsData) {
        return <FullScreenLoader />;
    }

    if (isError) {
        return (
            <div className="flex h-[50vh] flex-col items-center justify-center gap-4">
                <AlertCircle className="h-10 w-10 text-destructive" />
                <h2 className="text-xl font-semibold">
                    Gagal memuat pemesanan
                </h2>
                <Button onClick={() => window.location.reload()}>Coba Lagi</Button>
            </div>
        );
    }

    const bookings = (bookingsData?.data || []) as BookingResponseSchema[];
    const pageCount = bookingsData?.meta?.totalPages ?? 0;
    const pendingRescheduleCount = pendingReschedulesData?.meta?.total ?? 0;

    const chips = buildChips({
        status: { label: "Status", options: BOOKING_STATUS_OPTIONS },
        paymentStatus: {
            label: "Pembayaran",
            options: PAYMENT_STATUS_OPTIONS,
        },
    });

    return (
        <AdminPageWrapper
            title="Manajemen Pemesanan"
            subtitle="Lihat dan kelola pemesanan serta pengajuan perubahan jadwal untuk tempat olahraga Anda"
            actions={<CheckInScannerDialog />}
        >
            <Tabs defaultValue="bookings" className="space-y-4">
                <TabsList className="rounded-xl">
                    <TabsTrigger value="bookings" className="gap-2 rounded-lg">
                        <ListOrdered className="h-4 w-4" />
                        Daftar Pemesanan
                    </TabsTrigger>
                    <TabsTrigger
                        value="reschedules"
                        className="gap-2 rounded-lg"
                    >
                        <CalendarClock className="h-4 w-4" />
                        Pengajuan Ubah Jadwal
                        {pendingRescheduleCount > 0 && (
                            <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white">
                                {pendingRescheduleCount}
                            </span>
                        )}
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="bookings">
                    <Card className="rounded-xl border-border/60 shadow-sm">
                        <CardContent className="p-6">
                            <DataTable
                                columns={columns}
                                data={bookings}
                                pageCount={pageCount}
                                pagination={pagination}
                                onPaginationChange={setPagination}
                                onSearch={setSearchInput}
                                searchValue={searchInput}
                                searchPlaceholder="Cari ID, pelanggan, atau lapangan..."
                                sorting={sorting}
                                onSortingChange={setSorting}
                                isFetching={isFetching && !isLoading}
                                hasActiveFilters={hasActiveFilters}
                                activeFilterChips={chips}
                                onResetFilters={resetAll}
                                columnLabels={BOOKING_COLUMN_LABELS}
                                filters={
                                    <>
                                        <DataTableFacetedFilter
                                            title="Status"
                                            options={BOOKING_STATUS_OPTIONS}
                                            values={filters.status}
                                            onChange={(vals) =>
                                                setFilter("status", vals)
                                            }
                                        />
                                        <DataTableFacetedFilter
                                            title="Pembayaran"
                                            options={PAYMENT_STATUS_OPTIONS}
                                            values={filters.paymentStatus}
                                            onChange={(vals) =>
                                                setFilter("paymentStatus", vals)
                                            }
                                        />
                                    </>
                                }
                            />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="reschedules">
                    <Card className="rounded-xl border-border/60 shadow-sm">
                        <CardContent className="p-6">
                            <RescheduleRequestsPanel />
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </AdminPageWrapper>
    );
}

/**
 * Renter Bookings Page.
 */
export default function RenterBookingsPage() {
    return (
        <Suspense fallback={<FullScreenLoader />}>
            <RenterBookingsContent />
        </Suspense>
    );
}
