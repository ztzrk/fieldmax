"use client";

import { useState, useEffect, useMemo } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
    Calendar as CalendarIcon,
    CalendarOff,
    Clock,
    MapPin,
    Minus,
    Plus,
} from "lucide-react";
import {
    useFieldAvailabilityMeta,
    useCreateBooking,
} from "@/hooks/useBookings";
import { useRouter } from "next/navigation";
import { cn, formatPrice } from "@/lib/utils";
import { loadMidtransSnapScript } from "@/lib/midtrans";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { RefundPolicyBadge } from "@/components/shared/RefundPolicyFields";
import { formatRefundDeadlineHours } from "@/lib/refundPolicy";

interface BookingModalProps {
    fieldId: string;
    fieldName: string;
    venueName: string;
    pricePerHour: number;
    isRefundable?: boolean;
    refundDeadlineHours?: number;
    trigger?: React.ReactNode;
    isOpen?: boolean;
    onClose?: () => void;
    initialDate?: string;
    initialTime?: string | null;
}

const QUICK_DURATIONS = [1, 2, 3, 4];

/**
 * BookingModal Component
 *
 * Interactive booking dialog featuring Indonesian date localization, quick date
 * and duration selectors, multi-hour slot range highlighting, live per-hour
 * price breakdown, and Midtrans Snap integration.
 */
export function BookingModal({
    fieldId,
    fieldName,
    venueName,
    pricePerHour,
    isRefundable = true,
    refundDeadlineHours = 24,
    trigger,
    isOpen: controlledIsOpen,
    onClose,
    initialDate,
    initialTime = null,
}: BookingModalProps) {
    const [nowTime, setNowTime] = useState<Date>(() => new Date());
    const todayStr = format(nowTime, "yyyy-MM-dd");
    const tomorrowDate = addDays(nowTime, 1);
    const tomorrowStr = format(tomorrowDate, "yyyy-MM-dd");

    const [isOpen, setIsOpen] = useState(false);
    const [datePickerOpen, setDatePickerOpen] = useState(false);
    const [selectedDate, setSelectedDate] = useState(initialDate || todayStr);
    const [selectedTime, setSelectedTime] = useState<string | null>(
        initialTime
    );
    const [duration, setDuration] = useState(1);
    const [prevOpen, setPrevOpen] = useState(false);

    const router = useRouter();
    const { user } = useAuth();

    const actualIsOpen =
        controlledIsOpen !== undefined ? controlledIsOpen : isOpen;

    if (actualIsOpen !== prevOpen) {
        setPrevOpen(actualIsOpen);
        if (actualIsOpen) {
            const freshNow = new Date();
            setNowTime(freshNow);
            setSelectedDate(initialDate || format(freshNow, "yyyy-MM-dd"));
            setSelectedTime(initialTime ?? null);
            setDuration(1);
        }
    }

    const {
        data: availabilityMeta,
        isLoading: isAvailabilityLoading,
        refetch,
    } = useFieldAvailabilityMeta(fieldId, selectedDate);

    const availabilitySlots = useMemo(
        () => availabilityMeta?.slots || [],
        [availabilityMeta?.slots]
    );
    const availability = useMemo(
        () => availabilitySlots.map((s) => s.time),
        [availabilitySlots]
    );
    const activeBlocks = availabilityMeta?.blocks || [];

    const { mutate: createBooking, isPending: isCreatingBooking } =
        useCreateBooking();

    const handleOpenChange = (open: boolean) => {
        if (controlledIsOpen !== undefined) {
            if (!open) onClose?.();
        } else {
            setIsOpen(open);
        }
    };

    useEffect(() => {
        if (actualIsOpen) {
            refetch();
        }
    }, [actualIsOpen, selectedDate, refetch]);

    useEffect(() => {
        loadMidtransSnapScript();
    }, []);

    // Filter out past/lead-time slots on today
    const visibleSlots = useMemo(() => {
        const isToday = selectedDate === format(nowTime, "yyyy-MM-dd");
        return availabilitySlots.filter((slot) => {
            if (!isToday) return true;
            const startHour = parseInt(slot.time.split(":")[0], 10);
            return startHour >= nowTime.getHours() + 2;
        });
    }, [availabilitySlots, selectedDate, nowTime]);

    // Helper: check if a slot has N consecutive available hours
    const getConsecutiveAvailableCount = (startSlotTime: string): number => {
        const startHour = parseInt(startSlotTime.split(":")[0], 10);
        let count = 0;
        for (let i = 0; i < 12; i++) {
            const checkHour = startHour + i;
            if (checkHour >= 24) break;
            const checkTime = `${checkHour.toString().padStart(2, "0")}:00`;
            if (availability.includes(checkTime)) {
                count++;
            } else {
                break;
            }
        }
        return count;
    };

    const maxDurationForSelectedTime = selectedTime
        ? Math.max(1, Math.min(getConsecutiveAvailableCount(selectedTime), 12))
        : 12;

    const effectiveDuration = Math.max(1, Math.min(duration, 12));

    const handleDurationChange = (nextDuration: number) => {
        const clamped = Math.max(1, Math.min(nextDuration, 12));
        setDuration(clamped);
        if (selectedTime) {
            const consecutive = getConsecutiveAvailableCount(selectedTime);
            if (consecutive < clamped) {
                setSelectedTime(null);
            }
        }
    };

    const handleDateChange = (nextDateStr: string) => {
        setSelectedDate(nextDateStr);
        setSelectedTime(null);
    };

    const selectedSlots = useMemo(() => {
        if (!selectedTime) return [];
        const startHour = parseInt(selectedTime.split(":")[0], 10);
        const result: typeof availabilitySlots = [];
        for (let i = 0; i < effectiveDuration; i++) {
            const checkTime = `${(startHour + i).toString().padStart(2, "0")}:00`;
            const found = availabilitySlots.find((s) => s.time === checkTime);
            if (found) result.push(found);
        }
        return result;
    }, [selectedTime, effectiveDuration, availabilitySlots]);

    const totalPrice =
        selectedSlots.length > 0
            ? selectedSlots.reduce((sum, s) => sum + s.pricePerHour, 0)
            : pricePerHour * effectiveDuration;

    const selectedStartHour = selectedTime
        ? parseInt(selectedTime.split(":")[0], 10)
        : null;

    const endTimeDisplay =
        selectedStartHour !== null
            ? `${(selectedStartHour + effectiveDuration)
                  .toString()
                  .padStart(2, "0")}:00`
            : null;

    const selectedDateObj = new Date(`${selectedDate}T00:00:00`);
    const formattedSelectedDate = format(selectedDateObj, "EEEE, d MMM yyyy", {
        locale: idLocale,
    });

    const handleBooking = () => {
        if (!user) {
            handleOpenChange(false);
            router.push(
                `/login?redirect=${encodeURIComponent(`/fields/${fieldId}`)}`
            );
            return;
        }

        if (!selectedTime) return;

        if (user.role !== "USER") {
            toast.error("Pemesanan hanya dapat dilakukan oleh pengguna (User).");
            return;
        }

        createBooking(
            {
                fieldId,
                bookingDate: selectedDate,
                startTime: selectedTime,
                duration: effectiveDuration,
            },
            {
                onSuccess: (response: unknown) => {
                    handleOpenChange(false);
                    const res = response as {
                        data?: { snapToken?: string; booking?: { id?: string } };
                        snapToken?: string;
                        booking?: { id?: string };
                    };
                    const snapToken =
                        res?.data?.snapToken || res?.snapToken;
                    const bookingId =
                        res?.data?.booking?.id || res?.booking?.id;
                    const targetUrl = bookingId
                        ? `/bookings/${bookingId}`
                        : `/bookings`;

                    const snapGlobal =
                        typeof window !== "undefined"
                            ? (
                                  window as Window & {
                                      snap?: {
                                          pay: (
                                              token: string,
                                              callbacks: Record<
                                                  string,
                                                  () => void
                                              >
                                          ) => void;
                                      };
                                  }
                              ).snap
                            : undefined;

                    if (snapToken && snapGlobal) {
                        snapGlobal.pay(snapToken, {
                            onSuccess: function () {
                                toast.success("Pembayaran berhasil!");
                                router.push(targetUrl);
                            },
                            onPending: function () {
                                toast.info("Menunggu pembayaran...");
                                router.push(targetUrl);
                            },
                            onError: function () {
                                toast.error("Pembayaran gagal");
                                router.push(targetUrl);
                            },
                            onClose: function () {
                                toast.info("Pembayaran belum diselesaikan");
                                router.push(targetUrl);
                            },
                        });
                    } else {
                        router.push(targetUrl);
                    }
                },
            }
        );
    };

    const isRoleRestricted = Boolean(user && user.role !== "USER");

    return (
        <Dialog open={actualIsOpen} onOpenChange={handleOpenChange}>
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-[560px] md:max-w-[780px] max-h-[92vh] p-0 gap-0 overflow-hidden bg-card border-border shadow-2xl flex flex-col">
                {/* Modal Header */}
                <div className="px-5 sm:px-6 py-4 border-b border-border bg-muted/25 shrink-0 pr-12">
                    <DialogHeader className="text-left space-y-1">
                        <DialogTitle className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                            Pesan {fieldName}
                        </DialogTitle>
                        <DialogDescription className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="truncate">{venueName}</span>
                        </DialogDescription>
                    </DialogHeader>
                </div>

                {/* Scrollable Body: 2 Columns on Desktop */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <div className="grid grid-cols-1 md:grid-cols-12">
                        {/* Left Column: Date, Duration & Time Slot Grid */}
                        <div className="md:col-span-7 p-5 sm:p-6 space-y-6">
                            {/* Date Selection */}
                            <div
                                role="group"
                                aria-labelledby="booking-date-label"
                                className="space-y-2.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        id="booking-date-label"
                                        className="text-sm font-semibold text-foreground"
                                    >
                                        Tanggal Main
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleDateChange(todayStr)
                                            }
                                            className={cn(
                                                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors border",
                                                selectedDate === todayStr
                                                    ? "border-primary bg-primary/10 text-primary"
                                                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            Hari Ini
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleDateChange(tomorrowStr)
                                            }
                                            className={cn(
                                                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors border",
                                                selectedDate === tomorrowStr
                                                    ? "border-primary bg-primary/10 text-primary"
                                                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            Besok
                                        </button>
                                    </div>
                                </div>

                                <Popover
                                    open={datePickerOpen}
                                    onOpenChange={setDatePickerOpen}
                                >
                                    <PopoverTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="w-full h-11 justify-between rounded-xl border-border bg-background/60 px-3.5 text-sm font-medium hover:bg-muted/40"
                                        >
                                            <span className="flex items-center gap-2.5 truncate">
                                                <CalendarIcon className="h-4 w-4 text-primary shrink-0" />
                                                <span className="capitalize truncate">
                                                    {formattedSelectedDate}
                                                </span>
                                            </span>
                                            <span className="text-xs text-muted-foreground shrink-0">
                                                Ubah
                                            </span>
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent
                                        className="w-auto p-0"
                                        align="start"
                                    >
                                        <Calendar
                                            mode="single"
                                            locale={idLocale}
                                            selected={selectedDateObj}
                                            onSelect={(date) => {
                                                if (date) {
                                                    handleDateChange(
                                                        format(
                                                            date,
                                                            "yyyy-MM-dd"
                                                        )
                                                    );
                                                    setDatePickerOpen(false);
                                                }
                                            }}
                                            disabled={(date) =>
                                                date <
                                                new Date(
                                                    new Date().setHours(
                                                        0,
                                                        0,
                                                        0,
                                                        0
                                                    )
                                                )
                                            }
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>

                            {/* Duration Selector */}
                            <div
                                role="group"
                                aria-labelledby="booking-duration-label"
                                className="space-y-2.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        id="booking-duration-label"
                                        className="text-sm font-semibold text-foreground"
                                    >
                                        Durasi Bermain
                                    </span>
                                    {selectedTime && (
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            Maks. {maxDurationForSelectedTime}{" "}
                                            jam di jam ini
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="grid grid-cols-4 gap-1.5 flex-1 min-w-[200px]">
                                        {QUICK_DURATIONS.map((h) => (
                                            <button
                                                key={h}
                                                type="button"
                                                onClick={() =>
                                                    handleDurationChange(h)
                                                }
                                                className={cn(
                                                    "h-10 rounded-xl border text-xs font-semibold transition-all tabular-nums",
                                                    effectiveDuration === h
                                                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                                        : "border-border bg-background/60 text-foreground hover:border-primary/50 hover:bg-muted/40"
                                                )}
                                            >
                                                {h} Jam
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex items-center rounded-xl border border-border bg-background/60 h-10 px-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleDurationChange(
                                                    effectiveDuration - 1
                                                )
                                            }
                                            disabled={effectiveDuration <= 1}
                                            aria-label="Kurangi durasi"
                                            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-35"
                                        >
                                            <Minus className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="w-12 text-center text-xs font-semibold text-foreground tabular-nums">
                                            {effectiveDuration}j
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleDurationChange(
                                                    effectiveDuration + 1
                                                )
                                            }
                                            disabled={effectiveDuration >= 12}
                                            aria-label="Tambah durasi"
                                            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-35"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Time Slots Grid */}
                            <div
                                role="group"
                                aria-labelledby="booking-time-label"
                                className="space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        id="booking-time-label"
                                        className="text-sm font-semibold text-foreground"
                                    >
                                        Pilih Jam Mulai
                                    </span>
                                    {selectedTime && endTimeDisplay ? (
                                        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
                                            {selectedTime} – {endTimeDisplay}
                                        </span>
                                    ) : (
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {visibleSlots.length} slot terbuka
                                        </span>
                                    )}
                                </div>

                                {activeBlocks.length > 0 && (
                                    <div className="rounded-xl border border-status-warning/35 bg-status-warning/10 p-3 text-xs text-foreground flex items-start gap-2.5">
                                        <CalendarOff className="h-4 w-4 shrink-0 text-status-warning mt-0.5" />
                                        <div className="space-y-0.5">
                                            <p className="font-semibold">
                                                {activeBlocks.some(
                                                    (b) => b.isFullDay
                                                )
                                                    ? "Lapangan ditutup pada tanggal ini"
                                                    : "Sebagian jam diblokir pengelola"}
                                            </p>
                                            {activeBlocks.map((blk) => (
                                                <p
                                                    key={blk.id}
                                                    className="text-muted-foreground tabular-nums"
                                                >
                                                    {blk.isFullDay
                                                        ? "Seharian penuh"
                                                        : `${Math.floor(
                                                              blk.startMinute /
                                                                  60
                                                          )
                                                              .toString()
                                                              .padStart(
                                                                  2,
                                                                  "0"
                                                              )}:00 – ${Math.floor(
                                                              blk.endMinute / 60
                                                          )
                                                              .toString()
                                                              .padStart(
                                                                  2,
                                                                  "0"
                                                              )}:00`}
                                                    {blk.note
                                                        ? ` · ${blk.note}`
                                                        : ""}
                                                </p>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {isAvailabilityLoading ? (
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                        {Array.from({ length: 12 }).map(
                                            (_, idx) => (
                                                <Skeleton
                                                    key={idx}
                                                    className="h-14 rounded-xl"
                                                />
                                            )
                                        )}
                                    </div>
                                ) : visibleSlots.length > 0 ? (
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[268px] overflow-y-auto custom-scrollbar pr-1">
                                        {visibleSlots.map((slot) => {
                                            const slotHour = parseInt(
                                                slot.time.split(":")[0],
                                                10
                                            );
                                            const consecutiveAvailable =
                                                getConsecutiveAvailableCount(
                                                    slot.time
                                                );
                                            const canStartHere =
                                                consecutiveAvailable >=
                                                effectiveDuration;
                                            const isStartSelected =
                                                selectedTime === slot.time;
                                            const isInSelectedRange =
                                                selectedStartHour !== null &&
                                                slotHour > selectedStartHour &&
                                                slotHour <
                                                    selectedStartHour +
                                                        effectiveDuration;

                                            return (
                                                <button
                                                    key={slot.time}
                                                    type="button"
                                                    disabled={!canStartHere}
                                                    title={
                                                        !canStartHere
                                                            ? `Memerlukan ${effectiveDuration} jam berturut-turut`
                                                            : slot.tierName ||
                                                              "Pilih jam mulai"
                                                    }
                                                    onClick={() =>
                                                        setSelectedTime(
                                                            slot.time
                                                        )
                                                    }
                                                    className={cn(
                                                        "flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-all",
                                                        isStartSelected
                                                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                                            : isInSelectedRange
                                                              ? "border-primary/60 bg-primary/15 text-primary"
                                                              : canStartHere
                                                                ? "border-border bg-background/60 text-foreground hover:border-primary/50 hover:bg-muted/40"
                                                                : "border-border/50 bg-muted/30 text-muted-foreground opacity-45 cursor-not-allowed"
                                                    )}
                                                >
                                                    <span className="text-xs font-semibold tabular-nums">
                                                        {slot.time}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "text-[11px] tabular-nums mt-0.5",
                                                            isStartSelected
                                                                ? "text-primary-foreground/90"
                                                                : isInSelectedRange
                                                                  ? "text-primary font-medium"
                                                                  : "text-muted-foreground"
                                                        )}
                                                    >
                                                        {formatPrice(
                                                            slot.pricePerHour
                                                        )}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center text-muted-foreground">
                                        <Clock className="h-7 w-7 mb-2 opacity-40" />
                                        <p className="text-sm font-medium text-foreground">
                                            Tidak ada slot tersedia
                                        </p>
                                        <p className="text-xs mt-1">
                                            Silakan pilih tanggal lain untuk
                                            melihat jadwal kosong.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right Column: Live Receipt & Summary */}
                        <div className="md:col-span-5 border-t md:border-t-0 md:border-l border-border bg-muted/25 p-5 sm:p-6 flex flex-col justify-between gap-6">
                            <div className="space-y-4">
                                <h3 className="text-sm font-semibold text-foreground">
                                    Ringkasan Pemesanan
                                </h3>

                                <div className="rounded-xl border border-border bg-card p-4 space-y-2.5 text-xs">
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="text-muted-foreground">
                                            Tanggal
                                        </span>
                                        <span className="font-medium text-foreground capitalize text-right">
                                            {formattedSelectedDate}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="text-muted-foreground">
                                            Jam Main
                                        </span>
                                        <span className="font-semibold text-foreground tabular-nums text-right">
                                            {selectedTime && endTimeDisplay
                                                ? `${selectedTime} – ${endTimeDisplay}`
                                                : "Belum dipilih"}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="text-muted-foreground">
                                            Durasi
                                        </span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {effectiveDuration} Jam
                                        </span>
                                    </div>
                                </div>

                                {/* Per-hour Breakdown */}
                                <div className="space-y-2">
                                    <p className="text-xs font-medium text-muted-foreground">
                                        Rincian Tarif
                                    </p>
                                    {selectedSlots.length > 0 ? (
                                        <div className="space-y-1.5 max-h-[152px] overflow-y-auto custom-scrollbar pr-1">
                                            {selectedSlots.map((slot) => {
                                                const h = parseInt(
                                                    slot.time.split(":")[0],
                                                    10
                                                );
                                                const nextH = `${(h + 1)
                                                    .toString()
                                                    .padStart(2, "0")}:00`;
                                                return (
                                                    <div
                                                        key={slot.time}
                                                        className="flex items-center justify-between gap-2 rounded-lg bg-card/80 border border-border/60 px-3 py-2 text-xs"
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="font-medium text-foreground tabular-nums">
                                                                {slot.time} –{" "}
                                                                {nextH}
                                                            </p>
                                                            <p className="truncate text-[11px] text-muted-foreground">
                                                                {slot.tierName ||
                                                                    "Tarif Dasar"}
                                                            </p>
                                                        </div>
                                                        <span className="font-semibold text-foreground tabular-nums shrink-0">
                                                            {formatPrice(
                                                                slot.pricePerHour
                                                            )}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="rounded-xl border border-dashed border-border/80 bg-card/40 px-3.5 py-5 text-center text-xs text-muted-foreground">
                                            Pilih jam mulai di sebelah kiri
                                            untuk melihat rincian biaya per jam.
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-4 pt-3 border-t border-border">
                                <div className="rounded-xl border border-border/70 bg-card/70 p-3 space-y-1.5">
                                    <RefundPolicyBadge
                                        isRefundable={isRefundable}
                                        deadlineHours={refundDeadlineHours}
                                    />
                                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        {isRefundable
                                            ? `Pembatalan pesanan lunas berhak refund 100% jika diajukan minimal ${formatRefundDeadlineHours(refundDeadlineHours)} sebelum jadwal bermain.`
                                            : "Pesanan yang sudah dibayar tidak dapat dibatalkan atau direfund oleh pelanggan. Kebijakan ini akan terkunci pada tiket Anda."}
                                    </p>
                                </div>
                                <div className="flex items-end justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Total Pembayaran
                                        </p>
                                        <p className="text-2xl font-bold tracking-tight text-primary tabular-nums mt-0.5">
                                            {selectedTime
                                                ? formatPrice(totalPrice)
                                                : "-"}
                                        </p>
                                    </div>
                                    {selectedTime && (
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {effectiveDuration} jam
                                        </span>
                                    )}
                                </div>

                                {!user && (
                                    <p className="text-xs text-muted-foreground">
                                        Anda perlu masuk terlebih dahulu untuk
                                        melanjutkan ke pembayaran.
                                    </p>
                                )}
                                {isRoleRestricted && (
                                    <p className="text-xs text-destructive">
                                        Pemesanan hanya dapat dilakukan oleh
                                        akun Pengguna (User).
                                    </p>
                                )}

                                <div className="grid grid-cols-[auto_1fr] gap-2.5">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => handleOpenChange(false)}
                                        className="h-11 rounded-xl px-4 font-medium"
                                    >
                                        Batal
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled={
                                            isCreatingBooking ||
                                            isRoleRestricted ||
                                            (Boolean(user) && !selectedTime)
                                        }
                                        onClick={handleBooking}
                                        className="h-11 rounded-xl px-4 font-semibold"
                                    >
                                        {!user
                                            ? "Masuk & Pesan"
                                            : isCreatingBooking
                                              ? "Memproses..."
                                              : "Konfirmasi & Bayar"}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
