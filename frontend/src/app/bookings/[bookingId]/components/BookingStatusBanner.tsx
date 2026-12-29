"use client";

import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    BOOKING_STATUS_META,
    PAYMENT_STATUS_META,
    STATUS_DOT_STYLES,
    type StatusTone,
} from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { CalendarClock, RefreshCw, Ticket, XCircle } from "lucide-react";

const TONE_ICON_STYLES: Record<StatusTone, string> = {
    success: "bg-status-success/15 text-status-success",
    warning: "bg-status-warning/15 text-status-warning",
    info: "bg-status-info/15 text-status-info",
    destructive: "bg-destructive/15 text-destructive",
    neutral: "bg-muted text-muted-foreground",
};

function resolveStatusMeta(statusKey: string): {
    label: string;
    tone: StatusTone;
} {
    if (statusKey === "PAID" || statusKey === "CONFIRMED") {
        return { label: "Dikonfirmasi", tone: "success" };
    }
    if (statusKey === "PENDING") {
        return { label: "Menunggu Pembayaran", tone: "warning" };
    }
    return (
        BOOKING_STATUS_META[statusKey] ||
        PAYMENT_STATUS_META[statusKey] || {
            label: statusKey,
            tone: "neutral",
        }
    );
}

interface BookingStatusBannerProps {
    statusKey: string;
    bookingStatus: string;
    paymentStatus?: string;
    isRefreshing: boolean;
    canRequestReschedule: boolean;
    canPaidCancel: boolean;
    onCancelUnpaid: () => void;
    onCheckPaymentStatus: () => void;
    onPayNow: () => void;
    onOpenReschedule: () => void;
    onOpenPaidCancel: () => void;
}

export function BookingStatusBanner({
    statusKey,
    bookingStatus,
    paymentStatus,
    isRefreshing,
    canRequestReschedule,
    canPaidCancel,
    onCancelUnpaid,
    onCheckPaymentStatus,
    onPayNow,
    onOpenReschedule,
    onOpenPaidCancel,
}: BookingStatusBannerProps) {
    const statusMeta = resolveStatusMeta(statusKey);

    return (
        <div className="bg-card rounded-2xl border border-border/60 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
            <div
                className={cn(
                    "absolute top-0 right-0 w-36 h-36 rounded-full blur-3xl opacity-15 -mr-10 -mt-10 pointer-events-none",
                    STATUS_DOT_STYLES[statusMeta.tone]
                )}
            />

            <div className="flex items-center gap-4 z-10">
                <div
                    className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0",
                        TONE_ICON_STYLES[statusMeta.tone]
                    )}
                >
                    <Ticket className="w-6 h-6" />
                </div>
                <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Status Pemesanan
                    </p>
                    <h1 className="text-xl font-bold mt-0.5">
                        {statusMeta.label}
                    </h1>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 z-10 w-full sm:w-auto">
                {bookingStatus === "PENDING" && paymentStatus !== "PAID" && (
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button
                                variant="outline"
                                className="flex-1 sm:flex-none rounded-xl hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"
                            >
                                Batalkan
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    Apakah Anda yakin ingin membatalkan?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    Tindakan ini tidak dapat dibatalkan.
                                    Pemesanan Anda akan dibatalkan secara
                                    permanen.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Tutup</AlertDialogCancel>
                                <AlertDialogAction
                                    onClick={onCancelUnpaid}
                                    className="bg-destructive hover:bg-destructive/90"
                                >
                                    Ya, Batalkan
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                )}

                {bookingStatus === "PENDING" && paymentStatus === "PENDING" && (
                    <>
                        <Button
                            variant="outline"
                            onClick={onCheckPaymentStatus}
                            disabled={isRefreshing}
                            className="flex-1 sm:flex-none rounded-xl inline-flex items-center gap-2"
                        >
                            <RefreshCw
                                className={cn(
                                    "h-4 w-4",
                                    isRefreshing && "animate-spin text-primary"
                                )}
                            />
                            <span>
                                {isRefreshing ? "Memeriksa..." : "Cek Status"}
                            </span>
                        </Button>
                        <Button
                            onClick={onPayNow}
                            className="w-full sm:w-auto rounded-xl shadow-md shadow-primary/20 hover:shadow-primary/35 transition-all"
                        >
                            Bayar Sekarang
                        </Button>
                    </>
                )}

                {canRequestReschedule && (
                    <Button
                        variant="outline"
                        onClick={onOpenReschedule}
                        className="w-full sm:w-auto rounded-xl gap-2"
                    >
                        <CalendarClock className="h-4 w-4 text-primary" />
                        Ubah Jadwal
                    </Button>
                )}

                {canPaidCancel && (
                    <Button
                        variant="outline"
                        onClick={onOpenPaidCancel}
                        className="w-full sm:w-auto rounded-xl gap-2 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                    >
                        <XCircle className="h-4 w-4" />
                        Batalkan &amp; Refund
                    </Button>
                )}
            </div>
        </div>
    );
}
