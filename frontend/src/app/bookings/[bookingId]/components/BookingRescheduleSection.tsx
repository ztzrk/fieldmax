"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    RESCHEDULE_STATUS_META,
    StatusBadge,
} from "@/components/shared/StatusBadge";
import { formatDate, formatTime } from "@/lib/utils";
import { ArrowRight, CalendarClock } from "lucide-react";

export interface RescheduleRequestItem {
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
}

interface PendingRescheduleBannerProps {
    pendingReschedule: RescheduleRequestItem;
    isCancelling: boolean;
    onCancelRequest: (requestId: string) => void;
}

export function PendingRescheduleBanner({
    pendingReschedule,
    isCancelling,
    onCancelRequest,
}: PendingRescheduleBannerProps) {
    return (
        <div className="rounded-2xl border border-status-warning/30 bg-status-warning/10 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <CalendarClock className="h-5 w-5 text-status-warning shrink-0" />
                    <div>
                        <h3 className="font-semibold text-sm">
                            Pengajuan Perubahan Jadwal Sedang Diproses
                        </h3>
                        <p className="text-xs text-muted-foreground">
                            Menunggu persetujuan Mitra. Jadwal lama tetap
                            berlaku hingga disetujui.
                        </p>
                    </div>
                </div>
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isCancelling}
                            className="rounded-xl text-xs"
                        >
                            Batalkan Pengajuan
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                Batalkan Pengajuan Ubah Jadwal?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                Pengajuan ke{" "}
                                {formatDate(pendingReschedule.newBookingDate)}{" "}
                                pukul{" "}
                                {formatTime(pendingReschedule.newStartTime)} –{" "}
                                {formatTime(pendingReschedule.newEndTime)} akan
                                dibatalkan dan jadwal awal Anda tetap berlaku.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Tutup</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    onCancelRequest(pendingReschedule.id)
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
                <span className="font-semibold text-foreground tabular-nums">
                    {formatDate(pendingReschedule.newBookingDate)} &middot;{" "}
                    {formatTime(pendingReschedule.newStartTime)} –{" "}
                    {formatTime(pendingReschedule.newEndTime)}
                </span>
            </div>
            {pendingReschedule.reason && (
                <p className="text-xs text-muted-foreground">
                    <strong>Alasan Anda:</strong> {pendingReschedule.reason}
                </p>
            )}
        </div>
    );
}

export function RescheduleHistoryCard({
    rescheduleRequests,
}: {
    rescheduleRequests: RescheduleRequestItem[];
}) {
    if (rescheduleRequests.length === 0) return null;

    return (
        <Card className="border-border/60 shadow-sm rounded-2xl py-0 overflow-hidden">
            <CardHeader className="bg-muted/30 border-b border-border/50 py-4 px-6">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <CalendarClock className="h-5 w-5 text-primary" />
                    Riwayat Perubahan Jadwal
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-3">
                {rescheduleRequests.map((req) => {
                    const meta = RESCHEDULE_STATUS_META[req.status] ?? {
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
                                    {formatDate(req.createdAt)}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                                <span className="text-muted-foreground">
                                    {formatDate(req.oldBookingDate)} (
                                    {formatTime(req.oldStartTime)}–
                                    {formatTime(req.oldEndTime)})
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="font-semibold">
                                    {formatDate(req.newBookingDate)} (
                                    {formatTime(req.newStartTime)}–
                                    {formatTime(req.newEndTime)})
                                </span>
                            </div>
                            {req.reason && (
                                <p className="text-xs text-muted-foreground">
                                    <strong>Alasan:</strong> {req.reason}
                                </p>
                            )}
                            {req.status === "REJECTED" &&
                                req.rejectionReason && (
                                    <p className="text-xs text-destructive">
                                        <strong>Alasan Penolakan Mitra:</strong>{" "}
                                        {req.rejectionReason}
                                    </p>
                                )}
                        </div>
                    );
                })}
            </CardContent>
        </Card>
    );
}
