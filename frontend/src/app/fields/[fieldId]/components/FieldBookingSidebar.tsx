"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, CalendarOff, Clock } from "lucide-react";
import { addDays, format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { cn, formatPrice } from "@/lib/utils";
import { useFieldAvailabilityMeta } from "@/hooks/useBookings";
import { RefundPolicyBadge } from "@/components/shared/RefundPolicyFields";

interface FieldBookingSidebarProps {
    fieldId: string;
    pricePerHour: number;
    minPrice?: number;
    maxPrice?: number;
    hasDynamicPricing?: boolean;
    todayScheduleText?: string | null;
    isClosed: boolean;
    isRoleRestricted?: boolean;
    isRefundable?: boolean;
    refundDeadlineHours?: number;
    onBook: (initialDate?: string, initialTime?: string) => void;
}

/**
 * FieldBookingSidebar Component
 *
 * Sticky booking card featuring dynamic pricing range, live quick-slot
 * availability preview for today and tomorrow, policy highlights, and a
 * sticky mobile bottom bar for smaller viewports.
 */
export function FieldBookingSidebar({
    fieldId,
    pricePerHour,
    minPrice,
    maxPrice,
    hasDynamicPricing = false,
    todayScheduleText,
    isClosed,
    isRoleRestricted = false,
    isRefundable = true,
    refundDeadlineHours = 24,
    onBook,
}: FieldBookingSidebarProps) {
    const [now] = useState(() => new Date());
    const todayStr = format(now, "yyyy-MM-dd");
    const tomorrowDate = addDays(now, 1);
    const tomorrowStr = format(tomorrowDate, "yyyy-MM-dd");

    const [previewTab, setPreviewTab] = useState<"today" | "tomorrow">("today");
    const previewDate = previewTab === "today" ? todayStr : tomorrowStr;

    const { data: availabilityMeta, isLoading: isPreviewLoading } =
        useFieldAvailabilityMeta(fieldId, previewDate);

    const effectiveMinPrice =
        hasDynamicPricing && minPrice !== undefined ? minPrice : pricePerHour;
    const effectiveMaxPrice =
        hasDynamicPricing && maxPrice !== undefined ? maxPrice : pricePerHour;
    const hasPriceSpread = effectiveMaxPrice > effectiveMinPrice;

    const upcomingSlots = (availabilityMeta?.slots || []).filter((slot) => {
        if (previewTab !== "today") return true;
        const startHour = parseInt(slot.time.split(":")[0], 10);
        return startHour >= now.getHours() + 2;
    });

    const activeBlocks = availabilityMeta?.blocks || [];
    const isFullDayBlocked = activeBlocks.some((b) => b.isFullDay);
    const quickPreviewSlots = upcomingSlots.slice(0, 6);

    return (
        <>
            <aside className="lg:sticky lg:top-24 space-y-4">
                <div className="rounded-2xl border border-border bg-card shadow-lg overflow-hidden">
                    {/* Pricing Header */}
                    <div className="p-5 sm:p-6 border-b border-border/70 bg-muted/25 space-y-3">
                        <div className="space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">
                                {hasPriceSpread ? "Mulai dari" : "Tarif dasar"}
                            </p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                                    {formatPrice(effectiveMinPrice)}
                                </span>
                                <span className="text-sm font-medium text-muted-foreground">
                                    / jam
                                </span>
                            </div>
                            {hasPriceSpread && (
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    Tarif sesi hingga{" "}
                                    {formatPrice(effectiveMaxPrice)} / jam
                                </p>
                            )}
                            <div className="pt-1.5">
                                <RefundPolicyBadge
                                    isRefundable={isRefundable}
                                    deadlineHours={refundDeadlineHours}
                                />
                            </div>
                        </div>

                        {isClosed ? (
                            <div className="flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                                <span className="h-2 w-2 rounded-full bg-destructive shrink-0" />
                                <span>Lapangan ditutup sementara</span>
                            </div>
                        ) : !todayScheduleText ? (
                            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-3 py-2 text-xs font-medium text-muted-foreground">
                                <Clock className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                    Tutup hari ini — tersedia untuk tanggal lain
                                </span>
                            </div>
                        ) : null}
                    </div>

                    {/* Live Quick Availability Preview */}
                    <div className="p-5 sm:p-6 space-y-5">
                        {!isClosed && (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-foreground">
                                        Slot Tersedia
                                    </span>
                                    {!isPreviewLoading && (
                                        <span className="text-xs font-medium text-muted-foreground tabular-nums">
                                            {upcomingSlots.length > 0
                                                ? `${upcomingSlots.length} slot`
                                                : "Penuh / Tutup"}
                                        </span>
                                    )}
                                </div>

                                {/* Today / Tomorrow Toggle */}
                                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewTab("today")}
                                        className={cn(
                                            "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                                            previewTab === "today"
                                                ? "bg-card text-foreground shadow-xs"
                                                : "text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        Hari Ini
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setPreviewTab("tomorrow")
                                        }
                                        className={cn(
                                            "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                                            previewTab === "tomorrow"
                                                ? "bg-card text-foreground shadow-xs"
                                                : "text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        Besok (
                                        {format(tomorrowDate, "d MMM", {
                                            locale: idLocale,
                                        })}
                                        )
                                    </button>
                                </div>

                                {isPreviewLoading ? (
                                    <div className="grid grid-cols-3 gap-2">
                                        {Array.from({ length: 6 }).map(
                                            (_, idx) => (
                                                <Skeleton
                                                    key={idx}
                                                    className="h-12 rounded-xl"
                                                />
                                            )
                                        )}
                                    </div>
                                ) : isFullDayBlocked ? (
                                    <div className="flex items-start gap-2 rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-xs text-foreground">
                                        <CalendarOff className="h-4 w-4 shrink-0 text-status-warning mt-0.5" />
                                        <p>
                                            Lapangan diblokir penuh pada tanggal
                                            ini. Pilih tanggal lain di kalender.
                                        </p>
                                    </div>
                                ) : quickPreviewSlots.length > 0 ? (
                                    <div className="space-y-2.5">
                                        <div className="grid grid-cols-3 gap-2">
                                            {quickPreviewSlots.map((slot) => (
                                                <button
                                                    key={slot.time}
                                                    type="button"
                                                    disabled={isRoleRestricted}
                                                    onClick={() =>
                                                        onBook(
                                                            previewDate,
                                                            slot.time
                                                        )
                                                    }
                                                    className={cn(
                                                        "flex flex-col items-center justify-center rounded-xl border border-border bg-background/60 px-2 py-2 text-center transition-all",
                                                        isRoleRestricted
                                                            ? "opacity-50 cursor-not-allowed"
                                                            : "hover:border-primary hover:bg-primary/10 active:scale-[0.98]"
                                                    )}
                                                >
                                                    <span className="text-xs font-semibold text-foreground tabular-nums">
                                                        {slot.time}
                                                    </span>
                                                    <span className="text-[11px] text-primary font-medium tabular-nums">
                                                        {formatPrice(
                                                            slot.pricePerHour
                                                        )}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                        {upcomingSlots.length > 6 && (
                                            <button
                                                type="button"
                                                disabled={isRoleRestricted}
                                                onClick={() =>
                                                    onBook(previewDate)
                                                }
                                                className="w-full text-center text-xs font-medium text-primary hover:underline disabled:opacity-50 disabled:no-underline"
                                            >
                                                Lihat semua{" "}
                                                {upcomingSlots.length} slot
                                                tersedia &rarr;
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                                        Tidak ada slot tersisa untuk{" "}
                                        {previewTab === "today"
                                            ? "hari ini"
                                            : "besok"}
                                        . Cek tanggal lainnya.
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="space-y-2.5">
                            <Button
                                size="lg"
                                className="w-full h-12 rounded-xl text-sm font-semibold shadow-sm"
                                onClick={() => onBook(previewDate)}
                                disabled={isClosed || isRoleRestricted}
                            >
                                {isClosed
                                    ? "Lapangan Tidak Tersedia"
                                    : isRoleRestricted
                                      ? "Khusus Akun Pengguna"
                                      : "Pilih Jadwal & Pesan"}
                                {!isClosed && !isRoleRestricted && (
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                )}
                            </Button>

                            {isRoleRestricted && !isClosed && (
                                <p className="text-xs text-center text-muted-foreground leading-relaxed">
                                    Pemesanan hanya tersedia untuk akun Pengguna
                                    (User).
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </aside>

            {/* Mobile / Tablet Sticky Bottom Booking Bar */}
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pl-4 pr-18 py-3 backdrop-blur-md lg:hidden shadow-lg">
                <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-[11px] font-medium text-muted-foreground">
                            {hasPriceSpread ? "Mulai dari" : "Harga sewa"}
                        </p>
                        <p className="truncate text-base font-bold text-foreground tabular-nums">
                            {formatPrice(effectiveMinPrice)}
                            <span className="text-xs font-normal text-muted-foreground">
                                {" "}
                                / jam
                            </span>
                        </p>
                    </div>
                    <Button
                        size="default"
                        className="h-11 rounded-xl px-5 font-semibold shrink-0"
                        onClick={() => onBook(previewDate)}
                        disabled={isClosed || isRoleRestricted}
                    >
                        {isClosed
                            ? "Tutup"
                            : isRoleRestricted
                              ? "Khusus User"
                              : "Pilih Jadwal"}
                        {!isClosed && !isRoleRestricted && (
                            <ArrowRight className="ml-1.5 h-4 w-4" />
                        )}
                    </Button>
                </div>
            </div>
        </>
    );
}
