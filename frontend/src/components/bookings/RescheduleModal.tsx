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
    Clock,
    ArrowRight,
} from "lucide-react";
import {
    useFieldAvailability,
    useRequestReschedule,
} from "@/hooks/useBookings";
import { cn, formatDate, formatTime } from "@/lib/utils";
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
}

function getDurationHours(startTime: string, endTime: string): number {
    const [startH] = formatTime(startTime).split(":").map(Number);
    const [endH] = formatTime(endTime).split(":").map(Number);
    const diff = endH - startH;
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
}: RescheduleModalProps) {
    const currentDateStr = currentBookingDate.toString().split("T")[0];
    const currentStartHM = formatTime(currentStartTime);
    const durationHours = getDurationHours(currentStartTime, currentEndTime);

    const [selectedDate, setSelectedDate] = useState<string>(currentDateStr);
    const [selectedTime, setSelectedTime] = useState<string | null>(null);
    const [reason, setReason] = useState("");

    const {
        data: availability,
        isLoading: isAvailabilityLoading,
        refetch,
    } = useFieldAvailability(fieldId, selectedDate, bookingId);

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

    const availableStartTimes: string[] = (availability || []).filter(
        (startTime: string) => {
            const startHour = parseInt(startTime.split(":")[0], 10);

            if (startHour + durationHours > 24) return false;

            const now = new Date();
            const isToday = selectedDate === format(now, "yyyy-MM-dd");
            if (isToday) {
                const currentHM = format(now, "HH:mm");
                if (startTime <= currentHM) return false;
            }

            if (selectedDate === currentDateStr && startTime === currentStartHM) {
                return false;
            }

            for (let i = 0; i < durationHours; i++) {
                const checkTime = `${(startHour + i)
                    .toString()
                    .padStart(2, "0")}:00`;
                if (!availability?.includes(checkTime)) return false;
            }
            return true;
        }
    );

    const computedNewEndHM = selectedTime
        ? `${(parseInt(selectedTime.split(":")[0], 10) + durationHours)
              .toString()
              .padStart(2, "0")}:00`
        : null;

    const handleSubmit = () => {
        if (!selectedTime) return;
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
                                {currentStartHM} – {formatTime(currentEndTime)}
                            </p>
                        </div>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-background border">
                            {durationHours} Jam
                        </span>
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
                        ) : availableStartTimes.length > 0 ? (
                            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-[180px] overflow-y-auto p-1">
                                {availableStartTimes.map((time: string) => (
                                    <button
                                        key={time}
                                        type="button"
                                        onClick={() => setSelectedTime(time)}
                                        className={cn(
                                            "flex items-center justify-center py-2.5 text-sm rounded-lg transition-all border tabular-nums",
                                            selectedTime === time
                                                ? "bg-primary text-primary-foreground border-primary shadow-sm font-semibold"
                                                : "bg-background hover:bg-muted border-border/60 text-foreground"
                                        )}
                                    >
                                        {time}
                                    </button>
                                ))}
                            </div>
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
                    {selectedTime && computedNewEndHM && (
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
                            <span className="font-semibold text-primary text-right">
                                Tanpa Biaya Tambahan
                            </span>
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
                        disabled={!selectedTime || isPending}
                        className="rounded-xl"
                    >
                        {isPending ? "Mengirim..." : "Kirim Pengajuan"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
