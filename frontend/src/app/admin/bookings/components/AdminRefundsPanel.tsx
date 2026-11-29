"use client";

import { useState } from "react";
import { useAdminRefunds, useProcessRefund } from "@/hooks/useBookings";
import { formatDate, formatPrice, formatTime } from "@/lib/utils";
import {
    REFUND_STATUS_META,
    StatusBadge,
} from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Banknote, CheckCircle2, Search } from "lucide-react";
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { useDebounce } from "@/hooks/useDebounce";
import Link from "next/link";

interface AdminRefundItem {
    id: string;
    bookingId: string;
    amount: number;
    status: "PENDING" | "PROCESSED";
    bankName?: string | null;
    accountNumber?: string | null;
    accountHolderName?: string | null;
    refundReference?: string | null;
    adminNote?: string | null;
    processedAt?: string | null;
    createdAt: string;
    processedBy?: { id: string; fullName: string } | null;
    booking: {
        id: string;
        bookingDate: string;
        startTime: string;
        endTime: string;
        totalPrice: number;
        cancelledAt?: string | null;
        cancelledByRole?: string | null;
        cancellationReason?: string | null;
        user: {
            id: string;
            fullName: string;
            email: string;
            phoneNumber?: string | null;
        };
        field: {
            id: string;
            name: string;
            venue: { id: string; name: string };
        };
    };
}

export function AdminRefundsPanel() {
    const [page, setPage] = useState(1);
    const [statusFilter, setStatusFilter] = useState<string>("ALL");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 350);

    const [processTarget, setProcessTarget] = useState<AdminRefundItem | null>(
        null
    );
    const [refundReference, setRefundReference] = useState("");
    const [adminNote, setAdminNote] = useState("");

    const { data, isLoading, isError } = useAdminRefunds({
        page,
        limit: 10,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        search: debouncedSearch || undefined,
    });

    const { mutate: processRefund, isPending: isProcessing } =
        useProcessRefund();

    const refunds: AdminRefundItem[] = data?.data || [];
    const meta = data?.meta || { total: 0, page: 1, totalPages: 1 };

    const handleProcessSubmit = () => {
        if (!processTarget || !refundReference.trim()) return;
        processRefund(
            {
                refundId: processTarget.id,
                data: {
                    refundReference: refundReference.trim(),
                    adminNote: adminNote.trim() || undefined,
                },
            },
            {
                onSuccess: () => {
                    setProcessTarget(null);
                    setRefundReference("");
                    setAdminNote("");
                },
            }
        );
    };

    if (isLoading && !data) {
        return <FullScreenLoader />;
    }

    if (isError) {
        return (
            <div className="py-12 text-center text-sm text-destructive">
                Gagal memuat daftar pengembalian dana (refund).
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Cari ID booking, nama pelanggan, atau rekening..."
                        className="pl-9 rounded-xl"
                    />
                </div>
                <Select
                    value={statusFilter}
                    onValueChange={(val) => {
                        setStatusFilter(val);
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-full sm:w-[210px] rounded-xl">
                        <SelectValue placeholder="Filter status" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">Semua Status</SelectItem>
                        <SelectItem value="PENDING">Menunggu Refund</SelectItem>
                        <SelectItem value="PROCESSED">
                            Dana Dikembalikan
                        </SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {refunds.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 border border-dashed rounded-xl text-center bg-muted/10">
                    <Banknote className="h-10 w-10 text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">
                        Belum ada data pengembalian dana
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                        Pengajuan refund dari pemesanan yang dibatalkan akan
                        muncul di sini.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {refunds.map((item) => {
                        const statusMeta = REFUND_STATUS_META[item.status] ?? {
                            label: item.status,
                            tone: "neutral" as const,
                        };
                        const hasBankDetails = Boolean(
                            item.bankName &&
                                item.accountNumber &&
                                item.accountHolderName
                        );

                        return (
                            <div
                                key={item.id}
                                className="rounded-xl border border-border/70 bg-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                            >
                                <div className="space-y-2 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            href={`/admin/bookings/${item.bookingId}`}
                                            className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-foreground hover:underline"
                                        >
                                            #
                                            {item.bookingId
                                                .slice(0, 8)
                                                .toUpperCase()}
                                        </Link>
                                        <StatusBadge
                                            label={statusMeta.label}
                                            tone={statusMeta.tone}
                                            dot
                                        />
                                        <span className="text-xs text-muted-foreground">
                                            Dibatalkan oleh:{" "}
                                            <strong className="text-foreground">
                                                {item.booking
                                                    .cancelledByRole ===
                                                "RENTER"
                                                    ? "Mitra"
                                                    : item.booking
                                                            .cancelledByRole ===
                                                        "USER"
                                                      ? "Pelanggan"
                                                      : "Admin"}
                                            </strong>
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                        <div>
                                            <p className="font-semibold">
                                                {item.booking.field.venue.name}{" "}
                                                &mdash;{" "}
                                                {item.booking.field.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatDate(
                                                    item.booking.bookingDate
                                                )}{" "}
                                                &middot;{" "}
                                                {formatTime(
                                                    item.booking.startTime
                                                )}{" "}
                                                –{" "}
                                                {formatTime(
                                                    item.booking.endTime
                                                )}{" "}
                                                &middot;{" "}
                                                <span className="font-medium text-foreground">
                                                    {
                                                        item.booking.user
                                                            .fullName
                                                    }
                                                </span>{" "}
                                                ({item.booking.user.email})
                                            </p>
                                        </div>
                                        <p className="text-lg font-bold text-primary tabular-nums">
                                            {formatPrice(item.amount)}
                                        </p>
                                    </div>

                                    {item.booking.cancellationReason && (
                                        <p className="text-xs text-muted-foreground">
                                            <strong className="text-foreground">
                                                Alasan Pembatalan:
                                            </strong>{" "}
                                            {item.booking.cancellationReason}
                                        </p>
                                    )}

                                    <div className="rounded-lg bg-muted/40 border border-border/50 p-3 text-xs">
                                        {hasBankDetails ? (
                                            <div className="flex flex-wrap gap-x-6 gap-y-1">
                                                <span>
                                                    <strong>Bank/E-Wallet:</strong>{" "}
                                                    {item.bankName}
                                                </span>
                                                <span>
                                                    <strong>No. Rekening:</strong>{" "}
                                                    <span className="font-mono">
                                                        {item.accountNumber}
                                                    </span>
                                                </span>
                                                <span>
                                                    <strong>Atas Nama:</strong>{" "}
                                                    {item.accountHolderName}
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-amber-600 font-medium">
                                                Menunggu pelanggan melengkapi
                                                data rekening / e-wallet tujuan.
                                            </span>
                                        )}
                                    </div>

                                    {item.status === "PROCESSED" && (
                                        <p className="text-xs text-emerald-600">
                                            <strong>Referensi Transfer:</strong>{" "}
                                            {item.refundReference}
                                            {item.adminNote
                                                ? ` · Catatan: ${item.adminNote}`
                                                : ""}
                                        </p>
                                    )}
                                </div>

                                {item.status === "PENDING" && (
                                    <Button
                                        size="sm"
                                        disabled={!hasBankDetails}
                                        onClick={() => {
                                            setProcessTarget(item);
                                            setRefundReference("");
                                            setAdminNote("");
                                        }}
                                        className="rounded-xl gap-1.5 shrink-0"
                                    >
                                        <CheckCircle2 className="h-4 w-4" />
                                        Tandai Ditransfer
                                    </Button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-sm">
                    <span className="text-muted-foreground">
                        Halaman {meta.page} dari {meta.totalPages} (
                        {meta.total} refund)
                    </span>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => p - 1)}
                        >
                            Sebelumnya
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page >= meta.totalPages}
                            onClick={() => setPage((p) => p + 1)}
                        >
                            Berikutnya
                        </Button>
                    </div>
                </div>
            )}

            <Dialog
                open={!!processTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setProcessTarget(null);
                        setRefundReference("");
                        setAdminNote("");
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Transfer Refund</DialogTitle>
                        <DialogDescription>
                            {processTarget && (
                                <>
                                    Catat referensi transfer pengembalian dana
                                    sebesar{" "}
                                    <strong>
                                        {formatPrice(processTarget.amount)}
                                    </strong>{" "}
                                    ke{" "}
                                    <strong>
                                        {processTarget.bankName} (
                                        {processTarget.accountNumber})
                                    </strong>{" "}
                                    a.n.{" "}
                                    <strong>
                                        {processTarget.accountHolderName}
                                    </strong>
                                    .
                                </>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Nomor Referensi / Bukti Transfer *</Label>
                            <Input
                                value={refundReference}
                                onChange={(e) =>
                                    setRefundReference(e.target.value)
                                }
                                placeholder="Contoh: TRF-BCA-20261130-001"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Catatan Admin (Opsional)</Label>
                            <Textarea
                                value={adminNote}
                                onChange={(e) => setAdminNote(e.target.value)}
                                placeholder="Contoh: Sudah ditransfer melalui m-BCA."
                                rows={2}
                                maxLength={500}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setProcessTarget(null)}
                            disabled={isProcessing}
                        >
                            Batal
                        </Button>
                        <Button
                            onClick={handleProcessSubmit}
                            disabled={!refundReference.trim() || isProcessing}
                        >
                            {isProcessing
                                ? "Menyimpan..."
                                : "Konfirmasi Refund Selesai"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
