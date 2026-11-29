"use client";

import { useState } from "react";
import {
    useApproveRescheduleRequest,
    useRejectRescheduleRequest,
    useRenterRescheduleRequests,
} from "@/hooks/useBookings";
import { RenterRescheduleRequest } from "@/services/renter.service";
import { formatDate, formatTime } from "@/lib/utils";
import {
    RESCHEDULE_STATUS_META,
    StatusBadge,
} from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    ArrowRight,
    CalendarClock,
    Check,
    Search,
    X,
} from "lucide-react";
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { useDebounce } from "@/hooks/useDebounce";

export function RescheduleRequestsPanel() {
    const [page, setPage] = useState(1);
    const [statusFilter, setStatusFilter] = useState<string>("ALL");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 350);

    const [approveTarget, setApproveTarget] =
        useState<RenterRescheduleRequest | null>(null);
    const [rejectTarget, setRejectTarget] =
        useState<RenterRescheduleRequest | null>(null);
    const [rejectionReason, setRejectionReason] = useState("");

    const { data, isLoading, isError } = useRenterRescheduleRequests({
        page,
        limit: 10,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        search: debouncedSearch || undefined,
    });

    const { mutate: approve, isPending: isApproving } =
        useApproveRescheduleRequest();
    const { mutate: reject, isPending: isRejecting } =
        useRejectRescheduleRequest();

    const requests: RenterRescheduleRequest[] = data?.data || [];
    const meta = data?.meta || { total: 0, page: 1, totalPages: 1 };

    const handleApproveConfirm = () => {
        if (!approveTarget) return;
        approve(approveTarget.id, {
            onSuccess: () => setApproveTarget(null),
        });
    };

    const handleRejectConfirm = () => {
        if (!rejectTarget || !rejectionReason.trim()) return;
        reject(
            {
                requestId: rejectTarget.id,
                rejectionReason: rejectionReason.trim(),
            },
            {
                onSuccess: () => {
                    setRejectTarget(null);
                    setRejectionReason("");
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
                Gagal memuat daftar pengajuan perubahan jadwal.
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* Filters Row */}
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Cari ID booking, pelanggan, atau lapangan..."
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
                        <SelectItem value="PENDING">
                            Menunggu Persetujuan
                        </SelectItem>
                        <SelectItem value="APPROVED">Disetujui</SelectItem>
                        <SelectItem value="REJECTED">Ditolak</SelectItem>
                        <SelectItem value="CANCELLED">Dibatalkan</SelectItem>
                        <SelectItem value="EXPIRED">Kedaluwarsa</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {requests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 border border-dashed rounded-xl text-center bg-muted/10">
                    <CalendarClock className="h-10 w-10 text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">
                        Belum ada pengajuan perubahan jadwal
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                        Pengajuan ubah jadwal dari pelanggan akan muncul di sini.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {requests.map((req) => {
                        const statusMeta = RESCHEDULE_STATUS_META[
                            req.status
                        ] ?? {
                            label: req.status,
                            tone: "neutral" as const,
                        };
                        return (
                            <div
                                key={req.id}
                                className="rounded-xl border border-border/70 bg-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                            >
                                <div className="space-y-2.5 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">
                                            #{req.bookingId.slice(0, 8).toUpperCase()}
                                        </span>
                                        <StatusBadge
                                            label={statusMeta.label}
                                            tone={statusMeta.tone}
                                            dot
                                        />
                                        <span className="text-xs text-muted-foreground">
                                            Diajukan{" "}
                                            {formatDate(req.createdAt)}
                                        </span>
                                    </div>

                                    <div>
                                        <p className="font-semibold text-base">
                                            {req.booking.field.venue.name} &mdash;{" "}
                                            {req.booking.field.name}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            Pelanggan:{" "}
                                            <span className="font-medium text-foreground">
                                                {req.booking.user.fullName}
                                            </span>{" "}
                                            ({req.booking.user.email})
                                        </p>
                                    </div>

                                    {/* Schedule Comparison */}
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-lg bg-muted/40 border border-border/50 p-3 text-sm">
                                        <div>
                                            <span className="block text-[11px] uppercase tracking-wider text-muted-foreground">
                                                Jadwal Lama
                                            </span>
                                            <span className="font-medium">
                                                {formatDate(req.oldBookingDate)}{" "}
                                                &middot;{" "}
                                                <span className="tabular-nums">
                                                    {formatTime(
                                                        req.oldStartTime
                                                    )}{" "}
                                                    –{" "}
                                                    {formatTime(req.oldEndTime)}
                                                </span>
                                            </span>
                                        </div>
                                        <ArrowRight className="h-4 w-4 text-primary hidden sm:block shrink-0" />
                                        <div>
                                            <span className="block text-[11px] uppercase tracking-wider text-primary font-semibold">
                                                Jadwal Baru Diajukan
                                            </span>
                                            <span className="font-semibold text-primary">
                                                {formatDate(req.newBookingDate)}{" "}
                                                &middot;{" "}
                                                <span className="tabular-nums">
                                                    {formatTime(
                                                        req.newStartTime
                                                    )}{" "}
                                                    –{" "}
                                                    {formatTime(req.newEndTime)}
                                                </span>
                                            </span>
                                        </div>
                                    </div>

                                    {req.reason && (
                                        <p className="text-xs text-muted-foreground">
                                            <strong className="text-foreground">
                                                Alasan Pelanggan:
                                            </strong>{" "}
                                            {req.reason}
                                        </p>
                                    )}
                                    {req.status === "REJECTED" &&
                                        req.rejectionReason && (
                                            <p className="text-xs text-destructive">
                                                <strong>
                                                    Alasan Penolakan:
                                                </strong>{" "}
                                                {req.rejectionReason}
                                            </p>
                                        )}
                                </div>

                                {req.status === "PENDING" && (
                                    <div className="flex sm:flex-row lg:flex-col gap-2 shrink-0">
                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                setApproveTarget(req)
                                            }
                                            className="rounded-xl gap-1.5"
                                        >
                                            <Check className="h-4 w-4" />
                                            Setujui
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setRejectTarget(req);
                                                setRejectionReason("");
                                            }}
                                            className="rounded-xl gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                                        >
                                            <X className="h-4 w-4" />
                                            Tolak
                                        </Button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Pagination */}
            {meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-sm">
                    <span className="text-muted-foreground">
                        Halaman {meta.page} dari {meta.totalPages} (
                        {meta.total} pengajuan)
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

            {/* Approve Confirmation Dialog */}
            <AlertDialog
                open={!!approveTarget}
                onOpenChange={(open) => !open && setApproveTarget(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Setujui Perubahan Jadwal?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {approveTarget && (
                                <>
                                    Jadwal pemesanan{" "}
                                    <strong>
                                        #
                                        {approveTarget.bookingId
                                            .slice(0, 8)
                                            .toUpperCase()}
                                    </strong>{" "}
                                    akan dipindahkan ke{" "}
                                    <strong>
                                        {formatDate(
                                            approveTarget.newBookingDate
                                        )}{" "}
                                        pukul{" "}
                                        {formatTime(approveTarget.newStartTime)}{" "}
                                        –{" "}
                                        {formatTime(approveTarget.newEndTime)}
                                    </strong>{" "}
                                    jika slot masih tersedia.
                                </>
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isApproving}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleApproveConfirm}
                            disabled={isApproving}
                        >
                            {isApproving ? "Memproses..." : "Ya, Setujui"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Reject Dialog with Mandatory Reason */}
            <Dialog
                open={!!rejectTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setRejectTarget(null);
                        setRejectionReason("");
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Tolak Perubahan Jadwal</DialogTitle>
                        <DialogDescription>
                            Berikan alasan penolakan agar pelanggan mengetahui
                            mengapa pengajuan tidak dapat disetujui. Jadwal
                            awal tetap berlaku.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Alasan Penolakan *
                        </label>
                        <Textarea
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Contoh: Slot waktu yang diminta sudah dipesan untuk turnamen internal."
                            maxLength={500}
                            rows={3}
                            className="rounded-xl resize-none"
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setRejectTarget(null);
                                setRejectionReason("");
                            }}
                            disabled={isRejecting}
                        >
                            Batal
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleRejectConfirm}
                            disabled={!rejectionReason.trim() || isRejecting}
                        >
                            {isRejecting ? "Memproses..." : "Tolak Pengajuan"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
