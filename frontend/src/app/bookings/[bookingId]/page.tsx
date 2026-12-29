"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Calendar,
    CalendarClock,
    CheckCircle2,
    Clock,
    HelpCircle,
    MapPin,
    QrCode,
    Receipt,
    ShieldCheck,
    Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { RescheduleModal } from "@/components/bookings/RescheduleModal";
import { StarRating } from "@/components/reviews/StarRating";
import { RefundPolicyBadge } from "@/components/shared/RefundPolicyFields";
import {
    useCancelBooking,
    useCancelRescheduleRequest,
    useGetBookingById,
    useSubmitRefundAccount,
} from "@/hooks/useBookings";
import { loadMidtransSnapScript } from "@/lib/midtrans";
import { DEFAULT_REFUND_DEADLINE_HOURS } from "@/lib/refundPolicy";
import { formatDate, formatPrice, formatTime } from "@/lib/utils";
import { BookingStatusBanner } from "./components/BookingStatusBanner";
import { BookingRefundCard } from "./components/BookingRefundCard";
import {
    PendingRescheduleBanner,
    RescheduleHistoryCard,
    type RescheduleRequestItem,
} from "./components/BookingRescheduleSection";
import { BookingPaidCancelDialog } from "./components/BookingPaidCancelDialog";

interface PriceBreakdownItem {
    startTime: string;
    endTime: string;
    tierName?: string | null;
    pricePerHour: number;
}

/**
 * BookingDetailPage Component
 *
 * Displays detailed information about a specific booking, including status,
 * venue details, QR check-in pass, reschedule history, refund tracking,
 * and Midtrans Snap payment actions.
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
        loadMidtransSnapScript();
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
                    description: "Pemesanan Anda telah berstatus Dikonfirmasi.",
                });
            } else {
                toast.info("Status pembayaran masih menunggu", {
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
                <h1 className="text-xl font-semibold">
                    Pemesanan tidak ditemukan
                </h1>
                <Button variant="outline" asChild>
                    <Link href="/bookings">Kembali ke Pemesanan</Link>
                </Button>
            </div>
        );
    }

    const statusKey =
        booking.status === "CANCELLED" ||
        booking.status === "COMPLETED" ||
        booking.status === "NO_SHOW"
            ? booking.status
            : booking.payment?.status || booking.paymentStatus || booking.status;

    const rescheduleRequests = (booking.rescheduleRequests ||
        []) as RescheduleRequestItem[];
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

    const priceBreakdown = Array.isArray(booking.priceBreakdown)
        ? (booking.priceBreakdown as PriceBreakdownItem[])
        : [];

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
                    {/* Main Content Column */}
                    <div className="lg:col-span-2 space-y-6">
                        <BookingStatusBanner
                            statusKey={statusKey}
                            bookingStatus={booking.status}
                            paymentStatus={booking.payment?.status}
                            isRefreshing={isRefreshing}
                            canRequestReschedule={canRequestReschedule}
                            canPaidCancel={canPaidCancel}
                            onCancelUnpaid={() =>
                                cancelMutation.mutate(undefined)
                            }
                            onCheckPaymentStatus={handleCheckPaymentStatus}
                            onPayNow={handlePayment}
                            onOpenReschedule={() =>
                                setRescheduleModalOpen(true)
                            }
                            onOpenPaidCancel={() => setPaidCancelOpen(true)}
                        />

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

                        {booking.status === "CANCELLED" && (
                            <BookingRefundCard
                                cancelledByRole={booking.cancelledByRole}
                                cancelledAt={booking.cancelledAt}
                                cancellationReason={booking.cancellationReason}
                                refund={booking.refund}
                                bankName={bankName}
                                accountNumber={accountNumber}
                                accountHolderName={accountHolderName}
                                onBankNameChange={setBankName}
                                onAccountNumberChange={setAccountNumber}
                                onAccountHolderNameChange={setAccountHolderName}
                                onSubmitRefundAccount={
                                    handleRefundAccountSubmit
                                }
                                isSubmittingRefundAccount={
                                    submitRefundAccountMutation.isPending
                                }
                            />
                        )}

                        {pendingReschedule && (
                            <PendingRescheduleBanner
                                pendingReschedule={pendingReschedule}
                                isCancelling={
                                    cancelRescheduleMutation.isPending
                                }
                                onCancelRequest={(id) =>
                                    cancelRescheduleMutation.mutate(id)
                                }
                            />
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
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Tempat Olahraga
                                    </p>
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
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Lapangan
                                    </p>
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
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Jadwal Bermain
                                    </p>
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
                                        <span className="font-semibold tabular-nums">
                                            {formatTime(booking.startTime)} –{" "}
                                            {formatTime(booking.endTime)}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Informasi Pembayaran
                                    </p>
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
                            <div className="bg-status-warning/10 border border-status-warning/25 rounded-2xl p-6">
                                <div className="flex items-center gap-3 mb-3">
                                    <StarRating
                                        rating={booking.review.rating}
                                        size={20}
                                    />
                                    <span className="font-semibold text-status-warning">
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

                        <RescheduleHistoryCard
                            rescheduleRequests={rescheduleRequests}
                        />
                    </div>

                    {/* Sidebar: QR Ticket & Payment Summary */}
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
                                        <div className="w-full bg-status-success/10 text-status-success text-xs p-3 rounded-xl border border-status-success/25 font-medium flex items-center justify-center gap-2 tabular-nums">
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
                                {priceBreakdown.length > 0 ? (
                                    <div className="space-y-2">
                                        {priceBreakdown.map((item, idx) => (
                                            <div
                                                key={idx}
                                                className="flex justify-between items-center text-xs"
                                            >
                                                <span className="text-muted-foreground tabular-nums">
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
                                        ))}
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

            <BookingPaidCancelDialog
                open={paidCancelOpen}
                onClose={() => setPaidCancelOpen(false)}
                totalPrice={booking.totalPrice}
                refundDeadlineHours={refundDeadlineHoursSnapshot}
                bankName={bankName}
                accountNumber={accountNumber}
                accountHolderName={accountHolderName}
                cancelReason={cancelReason}
                onBankNameChange={setBankName}
                onAccountNumberChange={setAccountNumber}
                onAccountHolderNameChange={setAccountHolderName}
                onCancelReasonChange={setCancelReason}
                onSubmit={handlePaidCancelSubmit}
                isPending={cancelMutation.isPending}
            />
        </div>
    );
}
