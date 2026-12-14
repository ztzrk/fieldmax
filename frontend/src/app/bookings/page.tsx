"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, AlertCircle, History, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGetBookings } from "@/hooks/useBookings";
import { BookingResponseSchema } from "@/lib/schema/booking.schema";
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { ReviewDialog } from "@/components/reviews/ReviewDialog";
import { BookingCard } from "./components/BookingCard";
import { EmptyBookings } from "./components/EmptyBookings";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { FloatingScrollToTop } from "@/components/shared/FloatingScrollToTop";

// Helper to calculate start/end datetime
function getBookingDateTime(
    bookingDate: string | Date,
    timeValue: string | Date
) {
    const datePart = bookingDate.toString().split("T")[0];
    let timePart = timeValue.toString();
    if (timePart.includes("T")) {
        timePart = timePart.split("T")[1];
    }
    return new Date(`${datePart}T${timePart}`);
}

function getStartDateTime(booking: BookingResponseSchema) {
    return getBookingDateTime(booking.bookingDate, booking.startTime);
}

function getEndDateTime(booking: BookingResponseSchema) {
    if (booking.endMinute && booking.endMinute >= 1440) {
        const datePart = booking.bookingDate.toString().split("T")[0];
        const base = new Date(`${datePart}T00:00:00`);
        return new Date(base.getTime() + booking.endMinute * 60 * 1000);
    }
    return getBookingDateTime(booking.bookingDate, booking.endTime);
}

interface BookingListProps {
    list: BookingResponseSchema[];
    isPast?: boolean;
    onReview: (id: string) => void;
    now: Date;
}

function BookingList({
    list,
    isPast = false,
    onReview,
    now,
}: BookingListProps) {
    if (list.length === 0) return <EmptyBookings />;

    return (
        <div className="flex flex-col gap-4">
            {list.map((booking) => (
                <BookingCard
                    key={booking.id}
                    booking={booking}
                    onReview={onReview}
                    isPast={isPast || getEndDateTime(booking) <= now}
                />
            ))}
        </div>
    );
}

/**
 * BookingHistoryPage Component
 *
 * Displays a list of user bookings, separated into active tickets and order history.
 */
export default function BookingHistoryPage() {
    return (
        <RoleGuard role="USER">
            <BookingHistoryContent />
        </RoleGuard>
    );
}

function BookingHistoryContent() {
    const { data: bookingsData, isLoading, isError } = useGetBookings(1, 100);
    const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);

    if (isLoading) return <FullScreenLoader />;

    if (isError) {
        return (
            <div className="container py-20 flex flex-col items-center justify-center gap-4 min-h-[50vh]">
                <div className="h-12 w-12 bg-destructive/10 rounded-full flex items-center justify-center">
                    <AlertCircle className="h-6 w-6 text-destructive" />
                </div>
                <h2 className="text-xl font-semibold">
                    Gagal memuat pemesanan
                </h2>
                <p className="text-muted-foreground">
                    Terjadi kesalahan saat mengambil riwayat pemesanan. Silakan coba lagi.
                </p>
                <Button
                    variant="outline"
                    onClick={() => window.location.reload()}
                >
                    Coba Lagi
                </Button>
            </div>
        );
    }

    const bookings = bookingsData?.data || [];
    const now = new Date();

    const activeBookings = bookings
        .filter((booking: BookingResponseSchema) => {
            const endDateTime = getEndDateTime(booking);
            const isFuture = endDateTime > now;
            const isPending =
                (booking.status === "PENDING" ||
                    (booking as any).payment?.status === "PENDING" ||
                    booking.paymentStatus === "PENDING") &&
                booking.status !== "CANCELLED";

            const isFutureActive =
                isFuture &&
                booking.status !== "CANCELLED" &&
                booking.status !== "COMPLETED" &&
                booking.status !== "NO_SHOW";

            return isFutureActive || isPending;
        })
        .sort(
            (a: BookingResponseSchema, b: BookingResponseSchema) =>
                getStartDateTime(a).getTime() - getStartDateTime(b).getTime()
        );

    const historyBookings = bookings
        .filter((booking: BookingResponseSchema) => {
            const endDateTime = getEndDateTime(booking);
            const isPast = endDateTime <= now;
            const isCompletedOrCancelled =
                booking.status === "COMPLETED" ||
                booking.status === "CANCELLED" ||
                booking.status === "NO_SHOW" ||
                (booking as any).payment?.status === "FAILED" ||
                (booking as any).payment?.status === "EXPIRED" ||
                booking.paymentStatus === "FAILED" ||
                booking.paymentStatus === "EXPIRED";

            return (
                isCompletedOrCancelled ||
                (isPast && booking.status !== "PENDING")
            );
        })
        .sort(
            (a: BookingResponseSchema, b: BookingResponseSchema) =>
                getStartDateTime(b).getTime() - getStartDateTime(a).getTime()
        );

    return (
        <div className="min-h-screen bg-background">
            {/* Clean Non-Sticky Header Section */}
            <div className="border-b bg-gradient-to-b from-muted/40 to-background pt-8 pb-6">
                <div className="container max-w-5xl mx-auto px-4 sm:px-6">
                    <div className="flex flex-col gap-5">
                        <Link
                            href="/"
                            className="inline-flex w-fit text-muted-foreground hover:text-foreground transition-colors text-sm font-medium items-center gap-2"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Kembali ke Beranda
                        </Link>

                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                            <div>
                                <h1 className="text-3xl font-bold tracking-tight">
                                    Pemesanan Saya
                                </h1>
                                <p className="text-muted-foreground mt-1">
                                    Kelola jadwal bermain Anda dan lihat riwayat
                                    pemesanan
                                </p>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-medium">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                    <Ticket className="w-3.5 h-3.5" />
                                    {activeBookings.length} Tiket Aktif
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted text-muted-foreground border border-border/60">
                                    <History className="w-3.5 h-3.5" />
                                    {historyBookings.length} Riwayat
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container max-w-5xl mx-auto px-4 sm:px-6 py-8">
                <Tabs defaultValue="active" className="w-full">
                    <TabsList className="w-full sm:w-auto grid grid-cols-2 h-11 p-1 bg-muted/60 rounded-xl mb-8">
                        <TabsTrigger
                            value="active"
                            className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm transition-all font-medium"
                        >
                            <Ticket className="w-4 h-4 mr-2" />
                            Tiket Aktif ({activeBookings.length})
                        </TabsTrigger>
                        <TabsTrigger
                            value="history"
                            className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm transition-all font-medium"
                        >
                            <History className="w-4 h-4 mr-2" />
                            Riwayat Pemesanan ({historyBookings.length})
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent
                        value="active"
                        className="space-y-6 animate-in fade-in-50 duration-500 slide-in-from-bottom-2"
                    >
                        <BookingList list={activeBookings} onReview={setReviewBookingId} now={now} />
                    </TabsContent>

                    <TabsContent
                        value="history"
                        className="space-y-6 animate-in fade-in-50 duration-500 slide-in-from-bottom-2"
                    >
                        <BookingList list={historyBookings} isPast onReview={setReviewBookingId} now={now} />
                    </TabsContent>
                </Tabs>

                {reviewBookingId && (
                    <ReviewDialog
                        bookingId={reviewBookingId}
                        isOpen={!!reviewBookingId}
                        onClose={() => setReviewBookingId(null)}
                    />
                )}
            </div>
            {bookings.length > 0 && <FloatingScrollToTop />}
        </div>
    );
}
