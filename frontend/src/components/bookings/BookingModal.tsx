"use client";

import { useState, useEffect } from "react";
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Calendar as CalendarIcon, CalendarOff, Clock } from "lucide-react";
import {
    useFieldAvailabilityMeta,
    useCreateBooking,
} from "@/hooks/useBookings";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/utils";
import { FullScreenLoader } from "../FullScreenLoader";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface BookingModalProps {
    fieldId: string;
    fieldName: string;
    venueName: string;
    pricePerHour: number;
    trigger?: React.ReactNode;
    isOpen?: boolean;
    onClose?: () => void;
}

export function BookingModal({
    fieldId,
    fieldName,
    venueName,
    pricePerHour,
    trigger,
    isOpen: controlledIsOpen,
    onClose,
}: BookingModalProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedDate, setSelectedDate] = useState(
        format(new Date(), "yyyy-MM-dd")
    );
    const [selectedTime, setSelectedTime] = useState<string | null>(null);
    const [duration, setDuration] = useState(1);
    const [nowTime] = useState<Date>(() => new Date());
    const router = useRouter();
    const { user } = useAuth();

    const {
        data: availabilityMeta,
        isLoading: isAvailabilityLoading,
        refetch,
    } = useFieldAvailabilityMeta(fieldId, selectedDate);

    const availabilitySlots = availabilityMeta?.slots || [];
    const availability = availabilitySlots.map((s) => s.time);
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

    const actualIsOpen =
        controlledIsOpen !== undefined ? controlledIsOpen : isOpen;

    useEffect(() => {
        if (actualIsOpen) {
            refetch();
        }
    }, [actualIsOpen, selectedDate, refetch]);

    // Calculate max duration based on selected time
    const maxDuration =
        selectedTime && availability
            ? (() => {
                  const startHour = parseInt(selectedTime.split(":")[0]);
                  let count = 0;
                  // Check consecutive hours availability
                  for (let i = 0; i < 24; i++) {
                      const checkHour = startHour + i;
                      if (checkHour >= 24) break; // End of day constraint logic if needed, but standard is availability check
                      const checkTime = `${checkHour
                          .toString()
                          .padStart(2, "0")}:00`;
                      if (availability.includes(checkTime)) {
                          count++;
                      } else {
                          break;
                      }
                  }
                  // Cap at 12 hours max per booking if desired, or let it be flexible
                  return Math.min(count, 12);
              })()
            : 12;

    const effectiveDuration = maxDuration > 0 ? Math.min(duration, maxDuration) : duration;

    useEffect(() => {
        const snapScript = "https://app.sandbox.midtrans.com/snap/snap.js";
        const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "";
        const existingScript = document.querySelector(
            `script[src="${snapScript}"]`
        );

        if (!existingScript) {
            const script = document.createElement("script");
            script.src = snapScript;
            script.setAttribute("data-client-key", clientKey);
            script.async = true;
            document.body.appendChild(script);
        }
    }, []);

    const handleBooking = () => {
        if (!selectedTime) return;

        if (user?.role !== "USER") {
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
                onSuccess: (response: any) => {
                    handleOpenChange(false);
                    const snapToken =
                        response?.data?.snapToken || response?.snapToken;
                    const bookingId =
                        response?.data?.booking?.id || response?.booking?.id;
                    const targetUrl = bookingId
                        ? `/bookings/${bookingId}`
                        : `/bookings`;

                    if (
                        snapToken &&
                        typeof window !== "undefined" &&
                        (window as any).snap
                    ) {
                        (window as any).snap.pay(snapToken, {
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

    const selectedSlots = (() => {
        if (!selectedTime) return [];
        const startHour = parseInt(selectedTime.split(":")[0], 10);
        const result: typeof availabilitySlots = [];
        for (let i = 0; i < effectiveDuration; i++) {
            const checkTime = `${(startHour + i).toString().padStart(2, "0")}:00`;
            const found = availabilitySlots.find((s) => s.time === checkTime);
            if (found) result.push(found);
        }
        return result;
    })();

    const totalPrice =
        selectedSlots.length > 0
            ? selectedSlots.reduce((sum, s) => sum + s.pricePerHour, 0)
            : pricePerHour * effectiveDuration;

    const hasMixedTiers =
        selectedSlots.length > 1 &&
        new Set(selectedSlots.map((s) => s.pricePerHour)).size > 1;

    return (
        <Dialog open={actualIsOpen} onOpenChange={handleOpenChange}>
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent className="sm:max-w-[500px] p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-xl transition-all duration-300 border-none shadow-2xl">
                {/* Header */}
                <div className="p-6 border-b border-border/10 bg-muted/20">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-light tracking-tight">
                            Pesan{" "}
                            <span className="font-semibold text-primary">
                                {fieldName}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground/80">
                            {venueName}
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="p-6 space-y-8">
                    {/* Controls Row */}
                    <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                                Tanggal
                            </label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "w-full h-11 justify-start text-left font-normal rounded-xl border-border/50 bg-background/50 hover:bg-muted/30",
                                            !selectedDate &&
                                                "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {selectedDate ? (
                                            format(
                                                new Date(
                                                    `${selectedDate}T00:00:00`
                                                ),
                                                "PPP"
                                            )
                                        ) : (
                                            <span>Pilih tanggal</span>
                                        )}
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

                        <div className="space-y-2">
                            <label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                                Durasi
                            </label>
                            <Select
                                value={effectiveDuration.toString()}
                                onValueChange={(val) =>
                                    setDuration(parseInt(val))
                                }
                            >
                                <SelectTrigger className="h-11 rounded-xl border-border/50 bg-background/50 hover:bg-muted/30 transition-all">
                                    <SelectValue placeholder="Durasi" />
                                </SelectTrigger>
                                <SelectContent>
                                    {Array.from(
                                        { length: maxDuration },
                                        (_, i) => i + 1
                                    ).map((h) => (
                                        <SelectItem
                                            key={h}
                                            value={h.toString()}
                                        >
                                            {h} Jam
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Time Selection */}
                    <div className="space-y-3">
                        <label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground flex justify-between">
                            <span>Slot Tersedia</span>
                            {selectedTime && (
                                <span className="text-primary font-bold">
                                    {selectedTime}
                                </span>
                            )}
                        </label>

                        {activeBlocks.length > 0 && (
                            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                                <CalendarOff className="h-4 w-4 shrink-0 mt-0.5" />
                                <div className="space-y-0.5">
                                    <p className="font-semibold">
                                        {activeBlocks.some((b) => b.isFullDay)
                                            ? "Lapangan ditutup pada tanggal ini"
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

                        {isAvailabilityLoading ? (
                            <div className="h-32 flex items-center justify-center border rounded-xl border-dashed">
                                <FullScreenLoader />
                            </div>
                        ) : availability && availability.length > 0 ? (
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[200px] overflow-y-auto p-1 custom-scrollbar">
                                {availabilitySlots
                                    .filter((slot) => {
                                        const startHour = parseInt(
                                            slot.time.split(":")[0]
                                        );
                                        const isToday =
                                            selectedDate ===
                                            format(nowTime, "yyyy-MM-dd");
                                        if (
                                            isToday &&
                                            startHour < nowTime.getHours() + 2
                                        )
                                            return false;

                                        // Consecutive slots check
                                        for (let i = 0; i < effectiveDuration; i++) {
                                            const checkTime = `${(startHour + i)
                                                .toString()
                                                .padStart(2, "0")}:00`;
                                            if (
                                                !availability.includes(
                                                    checkTime
                                                )
                                            )
                                                return false;
                                        }
                                        return true;
                                    })
                                    .map((slot) => (
                                        <button
                                            key={slot.time}
                                            type="button"
                                            onClick={() =>
                                                setSelectedTime(slot.time)
                                            }
                                            className={`
                                                relative group flex flex-col items-center justify-center py-2 px-1 text-sm rounded-lg transition-all duration-200 border
                                                ${
                                                    selectedTime === slot.time
                                                        ? "bg-primary text-primary-foreground border-primary shadow-md scale-[1.03] font-medium"
                                                        : "bg-background hover:bg-muted border-border/40 hover:border-primary/30 text-muted-foreground hover:text-foreground"
                                                }
                                            `}
                                        >
                                            <span className="tabular-nums font-semibold">
                                                {slot.time}
                                            </span>
                                            <span
                                                className={`text-[10px] tabular-nums ${
                                                    selectedTime === slot.time
                                                        ? "text-primary-foreground/85"
                                                        : "text-muted-foreground"
                                                }`}
                                            >
                                                {formatPrice(slot.pricePerHour)}
                                            </span>
                                        </button>
                                    ))}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center p-8 border border-dashed rounded-xl text-muted-foreground/50 bg-muted/5">
                                <Clock className="h-8 w-8 mb-2 opacity-20" />
                                <p className="text-sm">Tidak ada slot tersedia</p>
                            </div>
                        )}
                    </div>

                    {/* Summary & Action */}
                    <div className="space-y-6 pt-2">
                        {selectedTime ? (
                            <div className="flex items-end justify-between p-4 bg-muted/20 border border-primary/10 rounded-2xl relative overflow-hidden">
                                <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent pointer-events-none" />
                                <div className="space-y-1 relative">
                                    <p className="text-xs text-muted-foreground uppercase tracking-wide">
                                        Total
                                    </p>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-3xl font-bold text-foreground tracking-tight tabular-nums">
                                            {formatPrice(totalPrice)}
                                        </span>
                                        <span className="text-sm text-muted-foreground/80 font-medium">
                                            / {effectiveDuration} jam
                                        </span>
                                    </div>
                                </div>
                                <div className="text-right relative">
                                    <p className="text-xs text-muted-foreground mb-1 tabular-nums">
                                        {hasMixedTiers
                                            ? "Tarif bertingkat"
                                            : `${formatPrice(selectedSlots[0]?.pricePerHour ?? pricePerHour)} / jam`}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="h-[88px] flex items-center justify-center text-muted-foreground/40 text-sm italic">
                                Pilih waktu untuk menghitung harga
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                            <Button
                                variant="ghost"
                                onClick={() => handleOpenChange(false)}
                                className="h-12 rounded-xl hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                            >
                                Batal
                            </Button>
                            <Button
                                disabled={!selectedTime || isCreatingBooking}
                                onClick={handleBooking}
                                className="h-12 rounded-xl text-base font-medium shadow-lg shadow-primary/20 hover:shadow-primary/30 hover:scale-[1.02] transition-all"
                            >
                                {isCreatingBooking
                                    ? "Memproses..."
                                    : "Konfirmasi Pemesanan"}
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
