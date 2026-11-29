"use client";

import { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import {
    Calendar as CalendarIcon,
    CalendarClock,
    CalendarOff,
    Clock,
    ArrowRight,
} from "lucide-react";
import {
    useFieldAvailabilityMeta,
    useRequestReschedule,
} from "@/hooks/useBookings";
import { cn, formatDate, formatPrice, formatTime } from "@/lib/utils";
import { FullScreenLoader } from "../FullScreenLoader";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

interface RescheduleModalProps {
    isOpen: boolean;
    onClose: () => void;
    bookingId: string;
    fieldId: string;
    fieldName: string;
    venueName: string;
    currentBookingDate: string;
    currentStartTime: string;
    currentEndTime: string;
    currentTotalPrice: number;
}

function getDurationHours(startTime: string, endTime: string): number {
    const [startH] = formatTime(startTime).split(":").map(Number);
    const [endH] = formatTime(endTime).split(":").map(Number);
    const resolvedEndH = endH === 0 && startH > 0 ? 24 : endH;
    const diff = resolvedEndH - startH;
    return diff > 0 ? diff : 1;
}

export function RescheduleModal({
    isOpen,
    onClose,
    bookingId,
    fieldId,
    fieldName,
    venueName,
    currentBookingDate,
    currentStartTime,
    currentEndTime,
    currentTotalPrice,
}: RescheduleModalProps) {
    const currentDateStr = currentBookingDate.toString().split("T")[0];
    const currentStartHM = formatTime(currentStartTime);
    const currentEndRaw = formatTime(currentEndTime);
    const currentEndDisplay =
        currentEndRaw === "00:00" && currentStartHM !== "00:00"
            ? "24:00"
            : currentEndRaw;
    const durationHours = getDurationHours(currentStartTime, currentEndTime);

    const [selectedDate, setSelectedDate] = useState<string>(currentDateStr);
    const [selectedTime, setSelectedTime] = useState<string | null>(null);
    const [reason, setReason] = useState("");
    const [nowTime] = useState<Date>(() => new Date());

    const {
        data: availabilityMeta,
        isLoading: isAvailabilityLoading,
        refetch,
    } = useFieldAvailabilityMeta(fieldId, selectedDate, bookingId);

    const availabilitySlots = availabilityMeta?.slots || [];
    const availabilityTimes = availabilitySlots.map((s) => s.time);
    const activeBlocks = availabilityMeta?.blocks || [];

    const { mutate: requestReschedule, isPending } =
        useRequestReschedule(bookingId);

    useEffect(() => {
        if (isOpen) {
            refetch();
        }
    }, [isOpen, refetch]);

    const handleClose = () => {
        setSelectedDate(currentDateStr);
        setSelectedTime(null);
        setReason("");
        onClose();
    };

    const candidateSlots = availabilitySlots
        .filter((slot) => {
            const startHour = parseInt(slot.time.split(":")[0], 10);

            if (startHour + durationHours > 24) return false;

            const isToday = selectedDate === format(nowTime, "yyyy-MM-dd");
            if (isToday) {
                const currentHM = format(nowTime, "HH:mm");
                if (slot.time <= currentHM) return false;
            }

            if (selectedDate === currentDateStr && slot.time === currentStartHM) {
                return false;
            }

            for (let i = 0; i < durationHours; i++) {
                const checkTime = `${(startHour + i)
                    .toString()
                    .padStart(2, "0")}:00`;
                if (!availabilityTimes.includes(checkTime)) return false;
            }
            return true;
        })
        .map((slot) => {
            const startHour = parseInt(slot.time.split(":")[0], 10);
            let totalSlotPrice = 0;
            for (let i = 0; i < durationHours; i++) {
                const checkTime = `${(startHour + i)
                    .toString()
                    .padStart(2, "0")}:00`;
                const s = availabilitySlots.find((x) => x.time === checkTime);
                totalSlotPrice += s ? s.pricePerHour : slot.pricePerHour;
            }
            return {
                ...slot,
                totalSlotPrice,
                exceedsPaidPrice: totalSlotPrice > currentTotalPrice,
            };
        });

    const selectedCandidate = candidateSlots.find(
        (c) => c.time === selectedTime
    );

    const computedNewEndHM = selectedTime
        ? `${(parseInt(selectedTime.split(":")[0], 10) + durationHours)
              .toString()
              .padStart(2, "0")}:00`
        : null;

    const handleSubmit = () => {
        if (!selectedTime || selectedCandidate?.exceedsPaidPrice) return;
        requestReschedule(
            {
                bookingDate: selectedDate,
                startTime: selectedTime,
                reason: reason.trim() || undefined,
            },
            {
                onSuccess: () => {
                    handleClose();
                },
            }
        );
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
            <DialogContent className="sm:max-w-[540px] p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-xl">
                <div className="p-6 border-b border-border/40 bg-muted/20">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold flex items-center gap-2">
                            <CalendarClock className="h-5 w-5 text-primary" />
                            Ajukan Perubahan Jadwal
                        </DialogTitle>
                        <DialogDescription>
                            {venueName} &middot; {fieldName} (Durasi tetap{" "}
                            {durationHours} jam)
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                    {/* Current Schedule Pill */}
                    <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 text-sm flex items-center justify-between gap-3">
                        <div>
                            <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                                Jadwal Saat Ini
                            </p>
                            <p className="font-semibold mt-0.5">
                                {formatDate(currentBookingDate)} &middot;{" "}
                                {currentStartHM} – {currentEndDisplay}
                            </p>
                        </div>
                        <div className="text-right">
                            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-background border block">
                                {durationHours} Jam
                            </span>
                            <span className="text-[11px] text-muted-foreground tabular-nums mt-1 block">
                                Maks. {formatPrice(currentTotalPrice)}
                            </span>
                        </div>
                    </div>

                    {/* Date Picker */}
                    <div className="space-y-2">
                        <label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                            Pilih Tanggal Baru
                        </label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    className={cn(
                                        "w-full h-11 justify-start text-left font-normal rounded-xl border-border/60",
                                        !selectedDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4 text-primary" />
                                    {selectedDate
                                        ? format(
                                              new Date(
                                                  `${selectedDate}T00:00:00`
                                              ),
                                              "EEEE, d MMMM yyyy",
                                              { locale: idLocale }
                                          )
                                        : "Pilih tanggal baru"}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent
                                className="w-auto p-0"
                                align="start"
                            >
                                <Calendar
                                    mode="single"
                                    selected={
                                        selectedDate
                                            ? new Date(
                                                  `${selectedDate}T00:00:00`
                                              )
                                            : undefined
                                    }
                                    onSelect={(date) => {
                                        if (date) {
                                            setSelectedDate(
                                                format(date, "yyyy-MM-dd")
                                            );
                                            setSelectedTime(null);
                                        }
                                    }}
                                    disabled={(date) =>
                                        date <
                                        new Date(
                                            new Date().setHours(0, 0, 0, 0)
                                        )
                                    }
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                    </div>

                    {activeBlocks.length > 0 && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                            <CalendarOff className="h-4 w-4 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                                <p className="font-semibold">
                                    {activeBlocks.some((b) => b.isFullDay)
                                        ? "Lapangan ditutup / maintenance pada tanggal ini"
                                        : "Sebagian jam ditutup / diblokir"}
                                </p>
                                {activeBlocks.map((blk) => (
                                    <p key={blk.id}>
                                        {blk.isFullDay
                                            ? "Seharian penuh"
                                            : `${Math.floor(blk.startMinute / 60).toString().padStart(2, "0")}:00 – ${Math.floor(blk.endMinute / 60).toString().padStart(2, "0")}:00`}
                                        {blk.note ? ` (${blk.note})` : ""}
                                    </p>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Available Time Slots */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                                Pilih Jam Mulai Baru ({durationHours} Jam)
                            </label>
                            {selectedTime && computedNewEndHM && (
                                <span className="text-xs font-semibold text-primary tabular-nums">
                                    {selectedTime} – {computedNewEndHM}
                                </span>
                            )}
                        </div>

                        {isAvailabilityLoading ? (
                            <div className="h-28 flex items-center justify-center border rounded-xl border-dashed">
                                <FullScreenLoader />
                            </div>
                        ) : candidateSlots.length > 0 ? (
                            <>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[190px] overflow-y-auto p-1">
                                    {candidateSlots.map((slot) => (
                                        <button
                                            key={slot.time}
                                            type="button"
                                            disabled={slot.exceedsPaidPrice}
                                            onClick={() =>
                                                setSelectedTime(slot.time)
                                            }
                                            title={
                                                slot.exceedsPaidPrice
                                                    ? `Total tarif (${formatPrice(slot.totalSlotPrice)}) melebihi pembayaran awal (${formatPrice(currentTotalPrice)})`
                                                    : undefined
                                            }
                                            className={cn(
                                                "flex flex-col items-center justify-center py-2 px-1 text-sm rounded-lg transition-all border tabular-nums",
                                                slot.exceedsPaidPrice
                                                    ? "bg-muted/40 text-muted-foreground/50 border-border/30 cursor-not-allowed line-through"
                                                    : selectedTime === slot.time
                                                      ? "bg-primary text-primary-foreground border-primary shadow-sm font-semibold"
                                                      : "bg-background hover:bg-muted border-border/60 text-foreground"
                                            )}
                                        >
                                            <span>{slot.time}</span>
                                            <span
                                                className={cn(
                                                    "text-[10px]",
                                                    selectedTime === slot.time
                                                        ? "text-primary-foreground/85"
                                                        : "text-muted-foreground"
                                                )}
                                            >
                                                {formatPrice(
                                                    slot.totalSlotPrice
                                                )}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                                {candidateSlots.some(
                                    (s) => s.exceedsPaidPrice
                                ) && (
                                    <p className="text-[11px] text-muted-foreground">
                                        Slot yang dicoret memiliki tarif lebih
                                        tinggi daripada pembayaran awal dan
                                        tidak dapat dipilih untuk reschedule.
                                    </p>
                                )}
                            </>
                        ) : (
                            <div className="flex flex-col items-center justify-center p-6 border border-dashed rounded-xl text-muted-foreground bg-muted/10">
                                <Clock className="h-7 w-7 mb-2 opacity-30" />
                                <p className="text-sm text-center">
                                    Tidak ada slot tersedia untuk durasi{" "}
                                    {durationHours} jam di tanggal ini
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Optional Reason */}
                    <div className="space-y-2">
                        <label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                            Alasan Perubahan (Opsional)
                        </label>
                        <Textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Contoh: Ada jadwal mendadak di kantor pada jam sebelumnya..."
                            maxLength={500}
                            rows={3}
                            className="rounded-xl resize-none"
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Pengajuan akan ditinjau oleh Mitra. Maksimal 1 kali
                            perubahan jadwal yang disetujui per tiket.
                        </p>
                    </div>

                    {/* Summary Preview */}
                    {selectedTime &&
                        computedNewEndHM &&
                        selectedCandidate && (
                            <div className="rounded-xl bg-primary/5 border border-primary/20 p-3.5 flex items-center justify-between gap-2 text-xs">
                                <div className="text-muted-foreground">
                                    <span className="block font-medium text-foreground">
                                        {formatDate(`${selectedDate}T00:00:00`)}
                                    </span>
                                    <span className="tabular-nums">
                                        {selectedTime} – {computedNewEndHM}
                                    </span>
                                </div>
                                <ArrowRight className="h-4 w-4 text-primary shrink-0" />
                                <div className="text-right">
                                    <span className="font-semibold text-primary block">
                                        Tanpa Biaya Tambahan
                                    </span>
                                    <span className="text-[11px] text-muted-foreground tabular-nums">
                                        Tarif slot:{" "}
                                        {formatPrice(
                                            selectedCandidate.totalSlotPrice
                                        )}
                                    </span>
                                </div>
                            </div>
                        )}
                </div>

                <div className="p-5 border-t border-border/40 bg-muted/10 flex items-center justify-end gap-2.5">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleClose}
                        disabled={isPending}
                        className="rounded-xl"
                    >
                        Batal
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSubmit}
                        disabled={
                            !selectedTime ||
                            selectedCandidate?.exceedsPaidPrice ||
                            isPending
                        }
                        className="rounded-xl"
                    >
                        {isPending ? "Mengirim..." : "Kirim Pengajuan"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
