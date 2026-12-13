"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    CardFooter,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
    useCancelBooking,
    useCancelRescheduleRequest,
    useGetBookingById,
    useSubmitRefundAccount,
} from "@/hooks/useBookings";
import { formatDate, formatPrice, formatTime, cn } from "@/lib/utils";
import { StarRating } from "@/components/reviews/StarRating";
import { RescheduleModal } from "@/components/bookings/RescheduleModal";
import {
    REFUND_STATUS_META,
    RESCHEDULE_STATUS_META,
    StatusBadge,
} from "@/components/shared/StatusBadge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    AlertCircle,
    Banknote,
    Calendar,
    CalendarClock,
    Clock,
    MapPin,
    Ticket,
    ShieldCheck,
    ArrowRight,
    Wallet,
    Receipt,
    ArrowLeft,
    RefreshCw,
    QrCode,
    CheckCircle2,
    HelpCircle,
    XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { toast } from "sonner";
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
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { RefundPolicyBadge } from "@/components/shared/RefundPolicyFields";
import {
    DEFAULT_REFUND_DEADLINE_HOURS,
    formatRefundDeadlineHours,
} from "@/lib/refundPolicy";

/**
 * BookingDetailPage Component
 *
 * Displays detailed information about a specific booking, including status,
 * venue details, and payment options. Handles cancellation and payment flows.
 */
export default function BookingDetailPage({
    params,
}: {
    params: Promise<{ bookingId: string }>;
}) {
    const { bookingId } = use(params);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const {
        data: booking,
        isLoading,
        isError,
        refetch,
    } = useGetBookingById(bookingId, {
        refetchInterval: (query) => {
            const status = query.state.data?.status;
            return status === "PENDING" ? 2500 : false;
        },
    });
    const snapToken = booking?.payment?.snapToken || booking?.snapToken || null;
    const [isPaymentLoading, setIsPaymentLoading] = useState(false);
    const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
    const [paidCancelOpen, setPaidCancelOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [bankName, setBankName] = useState("");
    const [accountNumber, setAccountNumber] = useState("");
    const [accountHolderName, setAccountHolderName] = useState("");
    const [nowMs, setNowMs] = useState<number>(() => Date.now());
    const cancelRescheduleMutation = useCancelRescheduleRequest(bookingId);
    const cancelMutation = useCancelBooking(bookingId);
    const submitRefundAccountMutation = useSubmitRefundAccount(bookingId);

    useEffect(() => {
        const timer = setInterval(() => {
            setNowMs(Date.now());
        }, 60000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const snapScript = "https://app.sandbox.midtrans.com/snap/snap.js";
        const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "";
        let script = document.querySelector(`script[src="${snapScript}"]`) as HTMLScriptElement;

        if (!script) {
            script = document.createElement("script");
            script.src = snapScript;
            script.setAttribute("data-client-key", clientKey);
            script.async = true;
            document.body.appendChild(script);
        }
    }, []);

    const handlePaidCancelSubmit = () => {
        if (
            !bankName.trim() ||
            !accountNumber.trim() ||
            !accountHolderName.trim()
        ) {
            return;
        }
        cancelMutation.mutate(
            {
                reason: cancelReason.trim() || undefined,
                bankName: bankName.trim(),
                accountNumber: accountNumber.trim(),
                accountHolderName: accountHolderName.trim(),
            },
            {
                onSuccess: () => {
                    setPaidCancelOpen(false);
                    setCancelReason("");
                    setBankName("");
                    setAccountNumber("");
                    setAccountHolderName("");
                },
            }
        );
    };

    const handleRefundAccountSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (
            !bankName.trim() ||
            !accountNumber.trim() ||
            !accountHolderName.trim()
        ) {
            return;
        }
        submitRefundAccountMutation.mutate({
            bankName: bankName.trim(),
            accountNumber: accountNumber.trim(),
            accountHolderName: accountHolderName.trim(),
        });
    };

    const handleCheckPaymentStatus = async () => {
        setIsRefreshing(true);
        try {
            const result = await refetch();
            if (
                result.data?.status === "CONFIRMED" ||
                result.data?.payment?.status === "PAID"
            ) {
                toast.success("Pembayaran terkonfirmasi!", {
                    description: "Pemesanan Anda telah berstatus CONFIRMED.",
                });
            } else {
                toast.info("Status pembayaran masih PENDING", {
                    description:
                        "Jika baru saja menyelesaikan transaksi, mohon tunggu sesaat dan periksa kembali.",
                });
            }
        } catch {
            toast.error("Gagal memeriksa status pembayaran.");
        } finally {
            setIsRefreshing(false);
        }
    };

    const handlePayment = () => {
        if (snapToken && window.snap) {
            window.snap.pay(snapToken, {
                onSuccess: function () {
                    toast.success("Pembayaran berhasil!");
                    refetch();
                },
                onPending: function () {
                    toast.info("Menunggu penyelesaian pembayaran...");
                    refetch();
                },
                onError: function () {
                    toast.error("Pembayaran gagal atau dibatalkan.");
                    refetch();
                },
                onClose: function () {
                    refetch();
                },
            });
        }
    };

    if (isLoading) {
        return <FullScreenLoader />;
    }

    if (isError || !booking) {
        return (
            <div className="container py-20 flex flex-col items-center justify-center gap-4 min-h-[50vh]">
                <div className="h-12 w-12 bg-destructive/10 rounded-full flex items-center justify-center">
                    <AlertCircle className="h-6 w-6 text-destructive" />
                </div>
                <h2 className="text-xl font-semibold">
                    Pemesanan tidak ditemukan
                </h2>
                <Button variant="outline" asChild>
                    <Link href="/bookings">Kembali ke Pemesanan</Link>
                </Button>
            </div>
        );
    }

    const getStatusStyles = (status: string) => {
        switch (status) {
            case "CONFIRMED":
            case "PAID":
                return {
                    badge: "bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-900",
                    icon: "text-emerald-600 bg-emerald-100 dark:bg-emerald-900/20",
                    glow: "bg-emerald-500",
                    label: "Dikonfirmasi",
                };
            case "PENDING":
                return {
                    badge: "bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-900",
                    icon: "text-amber-600 bg-amber-100 dark:bg-amber-900/20",
                    glow: "bg-amber-500",
                    label: "Menunggu Pembayaran",
                };
            case "CANCELLED":
            case "FAILED":
                return {
                    badge: "bg-red-500/10 text-red-600 border-red-200 dark:border-red-900",
                    icon: "text-red-600 bg-red-100 dark:bg-red-900/20",
                    glow: "bg-red-500",
                    label: status === "FAILED" ? "Gagal" : "Dibatalkan",
                };
            case "EXPIRED":
                return {
                    badge: "bg-zinc-500/10 text-zinc-600 border-zinc-200 dark:border-zinc-800",
                    icon: "text-zinc-600 bg-zinc-100 dark:bg-zinc-800",
                    glow: "bg-zinc-500",
                    label: "Kedaluwarsa",
                };
            case "COMPLETED":
                return {
                    badge: "bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-900",
                    icon: "text-blue-600 bg-blue-100 dark:bg-blue-900/20",
                    glow: "bg-blue-500",
                    label: "Selesai",
                };
            case "NO_SHOW":
                return {
                    badge: "bg-zinc-500/10 text-zinc-600 border-zinc-200 dark:border-zinc-800",
                    icon: "text-zinc-600 bg-zinc-100 dark:bg-zinc-800",
                    glow: "bg-zinc-500",
                    label: "Tidak Hadir",
                };
            default:
                return {
                    badge: "bg-gray-500/10 text-gray-600 border-gray-200 dark:border-gray-800",
                    icon: "text-gray-600 bg-gray-100 dark:bg-gray-800",
                    glow: "bg-gray-500",
                    label: status,
                };
        }
    };

    const statusKey =
        booking.status === "CANCELLED" ||
        booking.status === "COMPLETED" ||
        booking.status === "NO_SHOW"
            ? booking.status
            : booking.payment?.status || booking.paymentStatus || booking.status;

    const statusStyle = getStatusStyles(statusKey);

    const rescheduleRequests = (booking.rescheduleRequests || []) as Array<{
        id: string;
        oldBookingDate: string;
        oldStartTime: string;
        oldEndTime: string;
        newBookingDate: string;
        newStartTime: string;
        newEndTime: string;
        reason?: string | null;
        rejectionReason?: string | null;
        status: string;
        createdAt: string;
    }>;
    const pendingReschedule = rescheduleRequests.find(
        (r) => r.status === "PENDING"
    );
    const bookingDatePart = booking.bookingDate.toString().split("T")[0];
    const startHM = formatTime(booking.startTime);
    const startDateTimeWib = new Date(
        `${bookingDatePart}T${startHM}:00.000+07:00`
    );
    const hoursUntilStart =
        (startDateTimeWib.getTime() - nowMs) / (1000 * 60 * 60);
    const rescheduleCount = booking.rescheduleCount ?? 0;
    const isConfirmedPaidNotCheckedIn =
        booking.status === "CONFIRMED" &&
        (booking.payment?.status === "PAID" ||
            booking.paymentStatus === "PAID") &&
        !booking.checkedInAt;
    const canRequestReschedule =
        isConfirmedPaidNotCheckedIn &&
        rescheduleCount < 1 &&
        !pendingReschedule &&
        hoursUntilStart >= 24;
    const isRefundableSnapshot = booking.isRefundableSnapshot ?? true;
    const refundDeadlineHoursSnapshot =
        booking.refundDeadlineHoursSnapshot ?? DEFAULT_REFUND_DEADLINE_HOURS;
    const canPaidCancel =
        isConfirmedPaidNotCheckedIn &&
        isRefundableSnapshot &&
        hoursUntilStart >= refundDeadlineHoursSnapshot;
    const refundDeadlineDate = new Date(
        startDateTimeWib.getTime() -
            refundDeadlineHoursSnapshot * 60 * 60 * 1000
    );
    const formattedRefundDeadline = refundDeadlineDate.toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
    });

    return (
        <div className="min-h-screen bg-background py-8 sm:py-10">
            <div className="container max-w-5xl mx-auto px-4 sm:px-6">
                {/* Header & Back Button */}
                <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <Link
                        href="/bookings"
                        className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
                    >
                        <div className="w-8 h-8 rounded-full bg-muted/50 border flex items-center justify-center mr-2.5 group-hover:bg-muted transition-all">
                            <ArrowLeft className="h-4 w-4" />
                        </div>
                        Kembali ke Pemesanan
                    </Link>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                            Kode Tiket
                        </span>
                        <Badge
                            variant="outline"
                            className="font-mono text-xs tracking-wider px-3 py-1 rounded-full bg-muted/40"
                        >
                            #{booking.id.slice(0, 8).toUpperCase()}
                        </Badge>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Main Content Info */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Status Card */}
                        <div className="bg-card rounded-2xl border border-border/60 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
                            <div
                                className={cn(
                                    "absolute top-0 right-0 w-36 h-36 rounded-full blur-3xl opacity-20 -mr-10 -mt-10 pointer-events-none",
                                    statusStyle.glow
                                )}
                            />

                            <div className="flex items-center gap-4 z-10">
                                <div
                                    className={cn(
                                        "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0",
                                        statusStyle.icon
                                    )}
                                >
                                    <Ticket className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                        Status Pemesanan
                                    </p>
                                    <h2 className="text-xl font-bold mt-0.5">
                                        {statusStyle.label}
                                    </h2>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 z-10 w-full sm:w-auto">
                                {booking.status === "PENDING" &&
                                    booking.payment?.status !== "PAID" && (
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    className="flex-1 sm:flex-none rounded-xl hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 transition-colors"
                                                >
                                                    Batalkan
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>
                                                        Apakah Anda yakin ingin
                                                        membatalkan?
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Tindakan ini tidak dapat
                                                        dibatalkan. Pemesanan
                                                        Anda akan dibatalkan
                                                        secara permanen.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>
                                                        Tutup
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        onClick={() =>
                                                            cancelMutation.mutate(
                                                                undefined
                                                            )
                                                        }
                                                        className="bg-destructive hover:bg-destructive/90"
                                                    >
                                                        Ya, Batalkan
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    )}

                                {booking.status === "PENDING" &&
                                    booking.payment?.status === "PENDING" && (
                                        <>
                                            <Button
                                                variant="outline"
                                                onClick={
                                                    handleCheckPaymentStatus
                                                }
                                                disabled={isRefreshing}
                                                className="flex-1 sm:flex-none rounded-xl inline-flex items-center gap-2"
                                            >
                                                <RefreshCw
                                                    className={cn(
                                                        "h-4 w-4",
                                                        isRefreshing &&
                                                            "animate-spin text-primary"
                                                    )}
                                                />
                                                <span>
                                                    {isRefreshing
                                                        ? "Memeriksa..."
                                                        : "Cek Status"}
                                                </span>
                                            </Button>
                                            <Button
                                                onClick={handlePayment}
                                                disabled={isPaymentLoading}
                                                className="w-full sm:w-auto rounded-xl shadow-md shadow-primary/20 hover:shadow-primary/35 transition-all"
                                            >
                                                {isPaymentLoading ? (
                                                    <FullScreenLoader />
                                                ) : (
                                                    `Bayar Sekarang`
                                                )}
                                            </Button>
                                        </>
                                    )}

                                {canRequestReschedule && (
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            setRescheduleModalOpen(true)
                                        }
                                        className="w-full sm:w-auto rounded-xl gap-2"
                                    >
                                        <CalendarClock className="h-4 w-4 text-primary" />
                                        Ubah Jadwal
                                    </Button>
                                )}

                                {canPaidCancel && (
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            setPaidCancelOpen(true)
                                        }
                                        className="w-full sm:w-auto rounded-xl gap-2 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30"
                                    >
                                        <XCircle className="h-4 w-4" />
                                        Batalkan &amp; Refund
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Refund Policy Snapshot Banner */}
                        {booking.status !== "CANCELLED" && (
                            <div className="bg-card rounded-2xl border border-border/60 shadow-sm px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-1">
                                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                        Kebijakan Refund Tiket Ini
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {isRefundableSnapshot
                                            ? hoursUntilStart >=
                                              refundDeadlineHoursSnapshot
                                                ? `Batas pengajuan pembatalan & refund 100%: ${formattedRefundDeadline} WIB.`
                                                : `Batas waktu refund (${formattedRefundDeadline} WIB) telah terlewat.`
                                            : "Pemesanan ini bersifat Non-Refundable sesuai kebijakan saat transaksi. Jika berhalangan, Anda tetap dapat mengajukan ubah jadwal bila memenuhi syarat."}
                                    </p>
                                </div>
                                <RefundPolicyBadge
                                    isRefundable={isRefundableSnapshot}
                                    deadlineHours={refundDeadlineHoursSnapshot}
                                    className="shrink-0"
                                />
                            </div>
                        )}

                        {/* Cancellation & Refund Tracking Card */}
                        {booking.status === "CANCELLED" && (
                            <Card className="border-red-200/70 dark:border-red-900/50 shadow-sm rounded-2xl py-0 overflow-hidden">
                                <CardHeader className="bg-red-500/5 border-b border-border/50 py-4 px-6">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                                            <Banknote className="h-5 w-5 text-primary" />
                                            Informasi Pembatalan &amp; Refund
                                        </CardTitle>
                                        {booking.refund && (
                                            <StatusBadge
                                                label={
                                                    REFUND_STATUS_META[
                                                        booking.refund.status
                                                    ]?.label ||
                                                    booking.refund.status
                                                }
                                                tone={
                                                    REFUND_STATUS_META[
                                                        booking.refund.status
                                                    ]?.tone || "neutral"
                                                }
                                                dot
                                            />
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 space-y-4 text-sm">
                                    <div className="grid sm:grid-cols-2 gap-3">
                                        <div>
                                            <p className="text-xs text-muted-foreground">
                                                Dibatalkan Oleh
                                            </p>
                                            <p className="font-semibold">
                                                {booking.cancelledByRole ===
                                                "RENTER"
                                                    ? "Mitra Pengelola Lapangan"
                                                    : booking.cancelledByRole ===
                                                        "USER"
                                                      ? "Anda (Pelanggan)"
                                                      : "Sistem / Admin"}
                                            </p>
                                        </div>
                                        {booking.cancelledAt && (
                                            <div>
                                                <p className="text-xs text-muted-foreground">
                                                    Waktu Pembatalan
                                                </p>
                                                <p className="font-semibold">
                                                    {formatDate(
                                                        booking.cancelledAt
                                                    )}
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {booking.cancellationReason && (
                                        <div className="rounded-xl bg-muted/40 border border-border/60 p-3.5 text-xs">
                                            <strong className="block mb-1 text-foreground">
                                                Alasan Pembatalan:
                                            </strong>
                                            <p className="text-muted-foreground">
                                                {booking.cancellationReason}
                                            </p>
                                        </div>
                                    )}

                                    {booking.refund && (
                                        <div className="rounded-xl border border-border/60 p-4 space-y-3 bg-muted/20">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs text-muted-foreground">
                                                    Total Pengembalian Dana
                                                    (100%)
                                                </span>
                                                <span className="text-base font-bold text-primary tabular-nums">
                                                    {formatPrice(
                                                        booking.refund.amount
                                                    )}
                                                </span>
                                            </div>

                                            {booking.refund.bankName &&
                                            booking.refund.accountNumber &&
                                            booking.refund.accountHolderName ? (
                                                <div className="text-xs space-y-1 pt-2 border-t border-border/50">
                                                    <p className="font-semibold text-foreground">
                                                        Rekening / E-Wallet
                                                        Tujuan:
                                                    </p>
                                                    <p className="text-muted-foreground">
                                                        {
                                                            booking.refund
                                                                .bankName
                                                        }{" "}
                                                        &middot;{" "}
                                                        <span className="font-mono text-foreground">
                                                            {
                                                                booking.refund
                                                                    .accountNumber
                                                            }
                                                        </span>{" "}
                                                        (a.n.{" "}
                                                        {
                                                            booking.refund
                                                                .accountHolderName
                                                        }
                                                        )
                                                    </p>
                                                    {booking.refund.status ===
                                                        "PROCESSED" && (
                                                        <div className="pt-2 text-emerald-600 space-y-0.5">
                                                            <p>
                                                                <strong>
                                                                    Dana sudah
                                                                    ditransfer
                                                                </strong>{" "}
                                                                (Ref:{" "}
                                                                {
                                                                    booking
                                                                        .refund
                                                                        .refundReference
                                                                }
                                                                )
                                                            </p>
                                                            {booking.refund
                                                                .adminNote && (
                                                                <p className="text-muted-foreground">
                                                                    Catatan:{" "}
                                                                    {
                                                                        booking
                                                                            .refund
                                                                            .adminNote
                                                                    }
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <form
                                                    onSubmit={
                                                        handleRefundAccountSubmit
                                                    }
                                                    className="space-y-3 pt-2 border-t border-border/50"
                                                >
                                                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                                                        Lengkapi rekening bank
                                                        atau e-wallet tujuan
                                                        agar tim Admin kami
                                                        dapat mentransfer dana
                                                        refund Anda.
                                                    </p>
                                                    <div className="grid sm:grid-cols-3 gap-2.5">
                                                        <div className="space-y-1">
                                                            <Label className="text-xs">
                                                                Bank / E-Wallet
                                                                *
                                                            </Label>
                                                            <Input
                                                                value={bankName}
                                                                onChange={(e) =>
                                                                    setBankName(
                                                                        e.target
                                                                            .value
                                                                    )
                                                                }
                                                                placeholder="BCA / GoPay"
                                                                required
                                                            />
                                                        </div>
                                                        <div className="space-y-1">
                                                            <Label className="text-xs">
                                                                No. Rekening /
                                                                HP *
                                                            </Label>
                                                            <Input
                                                                value={
                                                                    accountNumber
                                                                }
                                                                onChange={(e) =>
                                                                    setAccountNumber(
                                                                        e.target
                                                                            .value
                                                                    )
                                                                }
                                                                placeholder="1234567890"
                                                                required
                                                            />
                                                        </div>
                                                        <div className="space-y-1">
                                                            <Label className="text-xs">
                                                                Atas Nama *
                                                            </Label>
                                                            <Input
                                                                value={
                                                                    accountHolderName
                                                                }
                                                                onChange={(e) =>
                                                                    setAccountHolderName(
                                                                        e.target
                                                                            .value
                                                                    )
                                                                }
                                                                placeholder="Nama Pemilik"
                                                                required
                                                            />
                                                        </div>
                                                    </div>
                                                    <Button
                                                        type="submit"
                                                        size="sm"
                                                        disabled={
                                                            submitRefundAccountMutation.isPending
                                                        }
                                                        className="rounded-xl"
                                                    >
                                                        {submitRefundAccountMutation.isPending
                                                            ? "Menyimpan..."
                                                            : "Simpan Rekening Tujuan Refund"}
                                                    </Button>
                                                </form>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {/* Active Pending Reschedule Banner */}
                        {pendingReschedule && (
                            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <CalendarClock className="h-5 w-5 text-amber-600 shrink-0" />
                                        <div>
                                            <h3 className="font-semibold text-sm">
                                                Pengajuan Perubahan Jadwal
                                                Sedang Diproses
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Menunggu persetujuan Mitra.
                                                Jadwal lama tetap berlaku hingga
                                                disetujui.
                                            </p>
                                        </div>
                                    </div>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={
                                                    cancelRescheduleMutation.isPending
                                                }
                                                className="rounded-xl text-xs"
                                            >
                                                Batalkan Pengajuan
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>
                                                    Batalkan Pengajuan Ubah
                                                    Jadwal?
                                                </AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Pengajuan ke{" "}
                                                    {formatDate(
                                                        pendingReschedule.newBookingDate
                                                    )}{" "}
                                                    pukul{" "}
                                                    {formatTime(
                                                        pendingReschedule.newStartTime
                                                    )}{" "}
                                                    –{" "}
                                                    {formatTime(
                                                        pendingReschedule.newEndTime
                                                    )}{" "}
                                                    akan dibatalkan dan jadwal
                                                    awal Anda tetap berlaku.
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>
                                                    Tutup
                                                </AlertDialogCancel>
                                                <AlertDialogAction
                                                    onClick={() =>
                                                        cancelRescheduleMutation.mutate(
                                                            pendingReschedule.id
                                                        )
                                                    }
                                                >
                                                    Ya, Batalkan Pengajuan
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                                <div className="rounded-xl bg-background/80 border border-border/60 p-3 text-xs flex flex-wrap items-center gap-2">
                                    <span className="text-muted-foreground">
                                        Jadwal baru yang diajukan:
                                    </span>
                                    <span className="font-semibold text-foreground">
                                        {formatDate(
                                            pendingReschedule.newBookingDate
                                        )}{" "}
                                        &middot;{" "}
                                        {formatTime(
                                            pendingReschedule.newStartTime
                                        )}{" "}
                                        –{" "}
                                        {formatTime(
                                            pendingReschedule.newEndTime
                                        )}
                                    </span>
                                </div>
                                {pendingReschedule.reason && (
                                    <p className="text-xs text-muted-foreground">
                                        <strong>Alasan Anda:</strong>{" "}
                                        {pendingReschedule.reason}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Reschedule Eligibility Hint */}
                        {isConfirmedPaidNotCheckedIn &&
                            !pendingReschedule &&
                            !canRequestReschedule && (
                                <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-xs text-muted-foreground flex items-center gap-2">
                                    <CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span>
                                        {rescheduleCount >= 1
                                            ? "Batas maksimal perubahan jadwal (1 kali) untuk tiket ini sudah digunakan."
                                            : "Perubahan jadwal hanya dapat diajukan paling lambat 24 jam sebelum waktu bermain."}
                                    </span>
                                </div>
                            )}

                        {/* Ticket Pass Details Card */}
                        <Card className="overflow-hidden border-border/60 shadow-sm rounded-2xl py-0">
                            <CardHeader className="bg-muted/30 border-b border-border/50 py-4 px-6">
                                <CardTitle className="text-base font-semibold flex items-center gap-2">
                                    <ShieldCheck className="h-5 w-5 text-primary" />
                                    Detail Tiket &amp; Jadwal
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 grid gap-6 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Tempat Olahraga
                                    </label>
                                    <p className="font-bold text-lg">
                                        {booking.field.venue.name}
                                    </p>
                                    <div className="flex items-start gap-1.5 text-sm text-muted-foreground">
                                        <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-primary/70" />
                                        <span>
                                            {booking.field.venue.address}
                                            {booking.field.venue.city &&
                                                `, ${booking.field.venue.city}`}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Lapangan
                                    </label>
                                    <p className="font-bold text-lg">
                                        {booking.field.name}
                                    </p>
                                    {booking.field.sportType && (
                                        <Badge
                                            variant="secondary"
                                            className="mt-1 rounded-full"
                                        >
                                            {typeof booking.field.sportType ===
                                            "string"
                                                ? booking.field.sportType
                                                : booking.field.sportType?.name}
                                        </Badge>
                                    )}
                                </div>
                            </CardContent>

                            {/* Perforated Ticket Divider */}
                            <div className="relative flex items-center">
                                <div className="h-6 w-3 rounded-r-full bg-background border-y border-r border-border/60" />
                                <div className="flex-1 border-t border-dashed border-border/80" />
                                <div className="h-6 w-3 rounded-l-full bg-background border-y border-l border-border/60" />
                            </div>

                            <CardContent className="p-6 grid gap-6 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Jadwal Bermain
                                    </label>
                                    <div className="flex items-center gap-2.5 text-sm">
                                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                            <Calendar className="h-4 w-4" />
                                        </div>
                                        <span className="font-semibold">
                                            {formatDate(booking.bookingDate)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2.5 text-sm">
                                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                            <Clock className="h-4 w-4" />
                                        </div>
                                        <span className="font-semibold">
                                            {formatTime(booking.startTime)} –{" "}
                                            {formatTime(booking.endTime)}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Informasi Pembayaran
                                    </label>
                                    <div className="flex items-center gap-2.5 text-sm">
                                        <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0 text-muted-foreground">
                                            <Wallet className="h-4 w-4" />
                                        </div>
                                        <span className="font-medium">
                                            {(booking.payment?.status ||
                                                booking.paymentStatus) ===
                                            "PENDING"
                                                ? "Menunggu Pembayaran"
                                                : "Midtrans Digital Payment"}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2.5 text-sm">
                                        <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0 text-muted-foreground">
                                            <Receipt className="h-4 w-4" />
                                        </div>
                                        <span className="font-mono text-xs text-muted-foreground">
                                            ID: {booking.id}
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Review Section */}
                        {booking.review && (
                            <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-2xl p-6">
                                <div className="flex items-center gap-3 mb-3">
                                    <StarRating
                                        rating={booking.review.rating}
                                        size={20}
                                    />
                                    <span className="font-semibold text-yellow-700 dark:text-yellow-500">
                                        Ulasan Anda
                                    </span>
                                </div>
                                {booking.review.comment && (
                                    <p className="text-muted-foreground italic">
                                        &ldquo;{booking.review.comment}&rdquo;
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Reschedule History Section */}
                        {rescheduleRequests.length > 0 && (
                            <Card className="border-border/60 shadow-sm rounded-2xl py-0 overflow-hidden">
                                <CardHeader className="bg-muted/30 border-b border-border/50 py-4 px-6">
                                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                                        <CalendarClock className="h-5 w-5 text-primary" />
                                        Riwayat Perubahan Jadwal
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 space-y-3">
                                    {rescheduleRequests.map((req) => {
                                        const meta = RESCHEDULE_STATUS_META[
                                            req.status
                                        ] ?? {
                                            label: req.status,
                                            tone: "neutral" as const,
                                        };
                                        return (
                                            <div
                                                key={req.id}
                                                className="rounded-xl border border-border/60 p-3.5 text-sm space-y-2"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <StatusBadge
                                                        label={meta.label}
                                                        tone={meta.tone}
                                                        dot
                                                    />
                                                    <span className="text-xs text-muted-foreground">
                                                        {formatDate(
                                                            req.createdAt
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                                    <span className="text-muted-foreground">
                                                        {formatDate(
                                                            req.oldBookingDate
                                                        )}{" "}
                                                        (
                                                        {formatTime(
                                                            req.oldStartTime
                                                        )}
                                                        –
                                                        {formatTime(
                                                            req.oldEndTime
                                                        )}
                                                        )
                                                    </span>
                                                    <ArrowRight className="h-3.5 w-3.5 text-primary shrink-0" />
                                                    <span className="font-semibold">
                                                        {formatDate(
                                                            req.newBookingDate
                                                        )}{" "}
                                                        (
                                                        {formatTime(
                                                            req.newStartTime
                                                        )}
                                                        –
                                                        {formatTime(
                                                            req.newEndTime
                                                        )}
                                                        )
                                                    </span>
                                                </div>
                                                {req.reason && (
                                                    <p className="text-xs text-muted-foreground">
                                                        <strong>Alasan:</strong>{" "}
                                                        {req.reason}
                                                    </p>
                                                )}
                                                {req.status === "REJECTED" &&
                                                    req.rejectionReason && (
                                                        <p className="text-xs text-destructive">
                                                            <strong>
                                                                Alasan
                                                                Penolakan Mitra:
                                                            </strong>{" "}
                                                            {
                                                                req.rejectionReason
                                                            }
                                                        </p>
                                                    )}
                                            </div>
                                        );
                                    })}
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Sidebar / Summary & QR Ticket */}
                    <div className="space-y-6">
                        {(booking.status === "CONFIRMED" ||
                            booking.status === "COMPLETED") && (
                            <Card className="border-border/60 shadow-sm rounded-2xl py-0 overflow-hidden">
                                <CardHeader className="bg-muted/30 border-b border-border/50 py-4 px-6">
                                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                                        <QrCode className="h-4 w-4 text-primary" />
                                        QR Tiket Masuk
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 flex flex-col items-center text-center gap-4">
                                    <div className="p-3 bg-white rounded-2xl border shadow-xs">
                                        <QRCodeSVG
                                            value={`FIELDMAX:${booking.id}`}
                                            size={168}
                                            level="M"
                                        />
                                    </div>
                                    {booking.checkedInAt ? (
                                        <div className="w-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs p-3 rounded-xl border border-emerald-500/20 font-medium flex items-center justify-center gap-2">
                                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                                            <span>
                                                Sudah Check-In pada{" "}
                                                {new Date(
                                                    booking.checkedInAt
                                                ).toLocaleTimeString("id-ID", {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </span>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground leading-relaxed">
                                            Tunjukkan QR Code ini kepada petugas
                                            tempat olahraga saat tiba di lokasi
                                            untuk verifikasi kehadiran.
                                        </p>
                                    )}

                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="w-full rounded-xl gap-2 text-xs"
                                            >
                                                <HelpCircle className="h-3.5 w-3.5 text-primary" />
                                                Cara Check-In &amp; Aturan
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-md">
                                            <DialogHeader>
                                                <DialogTitle className="flex items-center gap-2">
                                                    <QrCode className="h-5 w-5 text-primary" />
                                                    Panduan &amp; Aturan
                                                    Check-In
                                                </DialogTitle>
                                                <DialogDescription>
                                                    Ikuti langkah berikut saat
                                                    tiba di lokasi tempat
                                                    olahraga.
                                                </DialogDescription>
                                            </DialogHeader>

                                            <div className="space-y-5 text-sm">
                                                <div className="space-y-2.5">
                                                    <h4 className="font-semibold text-foreground">
                                                        Cara Melakukan Check-In
                                                    </h4>
                                                    <ol className="list-decimal pl-5 space-y-1.5 text-muted-foreground">
                                                        <li>
                                                            Datang ke tempat
                                                            olahraga sesuai
                                                            tanggal dan jam
                                                            bermain pada tiket.
                                                        </li>
                                                        <li>
                                                            Buka halaman detail
                                                            tiket ini dan
                                                            tunjukkan{" "}
                                                            <strong className="text-foreground">
                                                                QR Tiket Masuk
                                                            </strong>{" "}
                                                            (atau sebutkan Kode
                                                            Tiket{" "}
                                                            <span className="font-mono">
                                                                #
                                                                {booking.id
                                                                    .slice(0, 8)
                                                                    .toUpperCase()}
                                                            </span>
                                                            ) kepada petugas.
                                                        </li>
                                                        <li>
                                                            Petugas akan
                                                            memindai QR Code
                                                            Anda dan status
                                                            tiket otomatis
                                                            berubah menjadi{" "}
                                                            <strong className="text-foreground">
                                                                Sudah Check-In
                                                            </strong>
                                                            .
                                                        </li>
                                                    </ol>
                                                </div>

                                                <Separator />

                                                <div className="space-y-2.5">
                                                    <h4 className="font-semibold text-foreground">
                                                        Aturan Check-In
                                                    </h4>
                                                    <ul className="list-disc pl-5 space-y-1.5 text-muted-foreground">
                                                        <li>
                                                            <strong className="text-foreground">
                                                                Waktu Check-In:
                                                            </strong>{" "}
                                                            Dibuka mulai{" "}
                                                            <strong className="text-foreground">
                                                                15 menit sebelum
                                                                sesi dimulai
                                                            </strong>{" "}
                                                            hingga sesi bermain
                                                            berakhir.
                                                        </li>
                                                        <li>
                                                            <strong className="text-foreground">
                                                                1x Penggunaan:
                                                            </strong>{" "}
                                                            Setiap tiket hanya
                                                            berlaku untuk satu
                                                            kali check-in.
                                                        </li>
                                                        <li>
                                                            <strong className="text-foreground">
                                                                Ketidakhadiran
                                                                (No-Show):
                                                            </strong>{" "}
                                                            Jika tidak melakukan
                                                            check-in sampai sesi
                                                            berakhir, status
                                                            otomatis menjadi{" "}
                                                            <strong className="text-foreground">
                                                                Tidak Hadir
                                                            </strong>
                                                            , pembayaran tidak
                                                            dapat dikembalikan,
                                                            dan Anda tidak dapat
                                                            memberikan ulasan.
                                                        </li>
                                                    </ul>
                                                </div>
                                            </div>
                                        </DialogContent>
                                    </Dialog>
                                </CardContent>
                            </Card>
                        )}

                        <Card className="border-border/60 shadow-sm rounded-2xl h-fit py-0 overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b border-border/50 py-4 px-6">
                                <CardTitle className="text-base font-semibold">
                                    Ringkasan Pembayaran
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 space-y-4">
                                {booking.priceBreakdown &&
                                Array.isArray(booking.priceBreakdown) &&
                                booking.priceBreakdown.length > 0 ? (
                                    <div className="space-y-2">
                                        {booking.priceBreakdown.map(
                                            (item: any, idx: number) => (
                                                <div
                                                    key={idx}
                                                    className="flex justify-between items-center text-xs"
                                                >
                                                    <span className="text-muted-foreground">
                                                        {item.startTime} –{" "}
                                                        {item.endTime}
                                                        {item.tierName
                                                            ? ` (${item.tierName})`
                                                            : ""}
                                                    </span>
                                                    <span className="font-medium tabular-nums">
                                                        {formatPrice(
                                                            item.pricePerHour
                                                        )}
                                                    </span>
                                                </div>
                                            )
                                        )}
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-muted-foreground">
                                            Harga Sewa Lapangan
                                        </span>
                                        <span className="font-medium tabular-nums">
                                            {formatPrice(booking.totalPrice)}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-muted-foreground">
                                        Biaya Layanan
                                    </span>
                                    <span className="font-medium text-status-success">
                                        Gratis
                                    </span>
                                </div>
                                <Separator />
                                <div className="flex justify-between items-center">
                                    <span className="font-semibold">Total</span>
                                    <span className="text-2xl font-bold text-primary tabular-nums">
                                        {formatPrice(booking.totalPrice)}
                                    </span>
                                </div>

                                {booking.status === "CONFIRMED" && (
                                    <div className="bg-status-success/10 text-status-success text-xs p-3.5 rounded-xl text-center border border-status-success/25 font-medium">
                                        Pembayaran terverifikasi. Tunjukkan
                                        tiket ini saat tiba di lokasi!
                                    </div>
                                )}
                                {booking.status === "PENDING" &&
                                    booking.payment?.status === "PENDING" && (
                                        <Button
                                            onClick={handlePayment}
                                            disabled={isPaymentLoading}
                                            className="w-full h-11 rounded-xl shadow-md shadow-primary/20"
                                        >
                                            Bayar Sekarang{" "}
                                            <ArrowRight className="w-4 h-4 ml-2" />
                                        </Button>
                                    )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            <RescheduleModal
                isOpen={rescheduleModalOpen}
                onClose={() => setRescheduleModalOpen(false)}
                bookingId={booking.id}
                fieldId={booking.fieldId}
                fieldName={booking.field.name}
                venueName={booking.field.venue.name}
                currentBookingDate={booking.bookingDate}
                currentStartTime={booking.startTime}
                currentEndTime={booking.endTime}
                currentTotalPrice={booking.totalPrice}
            />

            {/* Paid Booking Cancellation & Refund Dialog */}
            <Dialog
                open={paidCancelOpen}
                onOpenChange={(open) => !open && setPaidCancelOpen(false)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Batalkan &amp; Ajukan Refund</DialogTitle>
                        <DialogDescription>
                            Anda berhak atas pengembalian dana penuh (100%
                            sebesar{" "}
                            <strong>{formatPrice(booking.totalPrice)}</strong>)
                            karena pembatalan dilakukan minimal{" "}
                            {formatRefundDeadlineHours(
                                refundDeadlineHoursSnapshot
                            )}{" "}
                            sebelum jadwal bermain.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Bank atau E-Wallet Tujuan Refund *</Label>
                            <Input
                                value={bankName}
                                onChange={(e) => setBankName(e.target.value)}
                                placeholder="Contoh: BCA, Mandiri, BRI, GoPay, DANA"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Nomor Rekening / Nomor E-Wallet *</Label>
                            <Input
                                value={accountNumber}
                                onChange={(e) =>
                                    setAccountNumber(e.target.value)
                                }
                                placeholder="Contoh: 1234567890"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Nama Pemilik Rekening *</Label>
                            <Input
                                value={accountHolderName}
                                onChange={(e) =>
                                    setAccountHolderName(e.target.value)
                                }
                                placeholder="Nama sesuai rekening"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Alasan Pembatalan (Opsional)</Label>
                            <Textarea
                                value={cancelReason}
                                onChange={(e) =>
                                    setCancelReason(e.target.value)
                                }
                                placeholder="Contoh: Rencana bermain dibatalkan oleh tim."
                                rows={2}
                                maxLength={500}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setPaidCancelOpen(false)}
                            disabled={cancelMutation.isPending}
                        >
                            Tutup
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handlePaidCancelSubmit}
                            disabled={
                                !bankName.trim() ||
                                !accountNumber.trim() ||
                                !accountHolderName.trim() ||
                                cancelMutation.isPending
                            }
                        >
                            {cancelMutation.isPending
                                ? "Memproses..."
                                : "Batalkan & Ajukan Refund"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
