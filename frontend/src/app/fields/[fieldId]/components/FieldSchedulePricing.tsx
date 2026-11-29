"use client";

import { Badge } from "@/components/ui/badge";
import {
    CalendarDays,
    CalendarOff,
    Clock,
    Tag,
} from "lucide-react";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import {
    FieldBlockResponse,
    FieldPricingRuleResponse,
    FieldScheduleResponse,
} from "@/lib/schema/field.schema";

const WEEK_DAYS = [
    { short: "Sen", full: "Senin", value: 1 },
    { short: "Sel", full: "Selasa", value: 2 },
    { short: "Rab", full: "Rabu", value: 3 },
    { short: "Kam", full: "Kamis", value: 4 },
    { short: "Jum", full: "Jumat", value: 5 },
    { short: "Sab", full: "Sabtu", value: 6 },
    { short: "Min", full: "Minggu", value: 0 },
];

const BLOCK_REASON_LABELS: Record<FieldBlockResponse["reason"], string> = {
    MAINTENANCE: "Pemeliharaan Lapangan",
    HOLIDAY: "Hari Libur",
    TOURNAMENT: "Turnamen",
    WALK_IN: "Pemakaian Walk-In",
    OTHER: "Jadwal Ditutup",
};

export function formatScheduleTime(
    isoString: string | Date,
    minuteOverride?: number,
    isClose = false
): string {
    if (minuteOverride !== undefined && minuteOverride > 0) {
        const h = Math.floor(minuteOverride / 60)
            .toString()
            .padStart(2, "0");
        const m = (minuteOverride % 60).toString().padStart(2, "0");
        return `${h}:${m}`;
    }
    try {
        const str =
            isoString instanceof Date
                ? isoString.toISOString()
                : String(isoString);
        if (!str || !str.includes("T")) return str;
        const date = new Date(str);
        const hoursNum = date.getUTCHours();
        const minutesNum = date.getUTCMinutes();
        if (isClose && hoursNum === 0 && minutesNum === 0) {
            return "24:00";
        }
        return `${hoursNum.toString().padStart(2, "0")}:${minutesNum
            .toString()
            .padStart(2, "0")}`;
    } catch {
        return String(isoString);
    }
}

export function formatMinuteHHMM(minutes: number): string {
    const h = Math.floor(minutes / 60)
        .toString()
        .padStart(2, "0");
    const m = (minutes % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
}

function formatDaysSummary(days: number[]): string {
    const sorted = Array.from(new Set(days)).sort((a, b) => a - b);
    const key = sorted.join(",");
    if (key === "0,1,2,3,4,5,6") return "Setiap Hari";
    if (key === "1,2,3,4,5") return "Senin – Jumat";
    if (key === "0,6") return "Sabtu – Minggu";
    const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    return sorted.map((d) => dayNames[d]).join(", ");
}

function getRuleGroupOrder(days: number[]): number {
    const sorted = Array.from(new Set(days)).sort((a, b) => a - b).join(",");
    if (sorted === "1,2,3,4,5") return 1;
    if (sorted === "0,6") return 2;
    if (sorted === "0,1,2,3,4,5,6") return 0;
    return 3;
}

interface FieldSchedulePricingProps {
    schedules: FieldScheduleResponse[];
    hasFieldOverride: boolean;
    basePricePerHour: number;
    pricingRules: FieldPricingRuleResponse[];
    upcomingBlocks: FieldBlockResponse[];
}

/**
 * FieldSchedulePricing Component
 *
 * Presents the weekly operating hours as a compact 7-day grid highlighting today,
 * sorted dynamic pricing rules, and any upcoming field blocks/maintenance dates.
 */
export function FieldSchedulePricing({
    schedules,
    hasFieldOverride,
    basePricePerHour,
    pricingRules,
    upcomingBlocks,
}: FieldSchedulePricingProps) {
    const todayDayOfWeek = new Date().getDay();
    const activeRules = pricingRules
        .filter((r) => r.isActive)
        .slice()
        .sort((a, b) => {
            const groupDiff =
                getRuleGroupOrder(a.daysOfWeek) -
                getRuleGroupOrder(b.daysOfWeek);
            if (groupDiff !== 0) return groupDiff;
            if (a.startMinute !== b.startMinute) {
                return a.startMinute - b.startMinute;
            }
            return a.pricePerHour - b.pricePerHour;
        });

    return (
        <div className="space-y-8">
            {/* Weekly Schedule */}
            <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <CalendarDays className="h-4 w-4" />
                        </div>
                        <h2 className="text-xl font-semibold tracking-tight text-foreground">
                            Jam Operasional Mingguan
                        </h2>
                    </div>
                    {hasFieldOverride && (
                        <Badge
                            variant="outline"
                            className="rounded-full border-primary/30 bg-primary/5 text-primary text-xs font-medium"
                        >
                            Jadwal Khusus Lapangan
                        </Badge>
                    )}
                </div>

                {schedules.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-6 text-sm text-muted-foreground">
                        Belum ada jadwal operasional yang diatur untuk lapangan ini.
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
                        {WEEK_DAYS.map((day) => {
                            const schedule = schedules.find(
                                (s) => s.dayOfWeek === day.value
                            );
                            const isToday = day.value === todayDayOfWeek;
                            return (
                                <div
                                    key={day.value}
                                    className={cn(
                                        "flex flex-col justify-between rounded-xl border p-3 transition-colors",
                                        isToday
                                            ? "border-primary/50 bg-primary/10"
                                            : "border-border bg-card",
                                        !schedule && "opacity-75"
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-1.5 mb-2">
                                        <span
                                            className={cn(
                                                "text-xs font-semibold",
                                                isToday
                                                    ? "text-primary"
                                                    : "text-foreground"
                                            )}
                                        >
                                            <span className="xl:hidden">
                                                {day.full}
                                            </span>
                                            <span className="hidden xl:inline">
                                                {day.short}
                                            </span>
                                        </span>
                                        {isToday && (
                                            <span
                                                className="h-1.5 w-1.5 rounded-full bg-primary"
                                                title="Hari Ini"
                                            />
                                        )}
                                    </div>
                                    {schedule ? (
                                        <div className="space-y-0.5 text-xs tabular-nums">
                                            <p className="font-semibold text-foreground">
                                                {formatScheduleTime(
                                                    schedule.openTime,
                                                    schedule.openMinute
                                                )}
                                            </p>
                                            <p className="text-muted-foreground">
                                                s.d.{" "}
                                                {formatScheduleTime(
                                                    schedule.closeTime,
                                                    schedule.closeMinute,
                                                    true
                                                )}
                                            </p>
                                        </div>
                                    ) : (
                                        <p className="text-xs font-medium text-destructive">
                                            Tutup
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Dynamic Pricing Tiers */}
            {activeRules.length > 0 && (
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <Tag className="h-4 w-4" />
                            </div>
                            <h2 className="text-xl font-semibold tracking-tight text-foreground">
                                Skema Tarif per Sesi
                            </h2>
                        </div>
                        <span className="text-xs font-medium text-muted-foreground tabular-nums">
                            Tarif dasar {formatPrice(basePricePerHour)} / jam
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
                            <div className="min-w-0 space-y-0.5">
                                <p className="font-semibold text-sm text-foreground">
                                    Tarif Dasar (Reguler)
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Berlaku di luar jam tarif khusus
                                </p>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                                <span className="text-base font-bold text-foreground">
                                    {formatPrice(basePricePerHour)}
                                </span>
                                <span className="block text-[11px] text-muted-foreground">
                                    per jam
                                </span>
                            </div>
                        </div>

                        {activeRules.map((rule) => (
                            <div
                                key={rule.id}
                                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3.5"
                            >
                                <div className="min-w-0 space-y-1">
                                    <p className="truncate font-semibold text-sm text-foreground">
                                        {rule.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                                        <span>
                                            {formatDaysSummary(rule.daysOfWeek)}
                                        </span>
                                        <span aria-hidden="true">&middot;</span>
                                        <span className="inline-flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            {formatMinuteHHMM(rule.startMinute)}–
                                            {formatMinuteHHMM(rule.endMinute)}
                                        </span>
                                    </div>
                                </div>
                                <div className="shrink-0 text-right tabular-nums">
                                    <span className="text-base font-bold text-primary">
                                        {formatPrice(rule.pricePerHour)}
                                    </span>
                                    <span className="block text-[11px] text-muted-foreground">
                                        per jam
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Upcoming Field Blocks / Maintenance Notice */}
            {upcomingBlocks.length > 0 && (
                <section className="rounded-2xl border border-status-warning/35 bg-status-warning/10 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center gap-2.5 text-status-warning">
                        <CalendarOff className="h-4 w-4 shrink-0" />
                        <h3 className="text-sm font-semibold text-foreground">
                            Jadwal Pemeliharaan &amp; Penutupan Terjadwal
                        </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {upcomingBlocks.slice(0, 4).map((blk) => (
                            <div
                                key={blk.id}
                                className="rounded-xl border border-status-warning/25 bg-card/80 px-3.5 py-2.5 text-xs space-y-0.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-foreground">
                                        {formatDate(blk.blockDate)}
                                    </span>
                                    <span className="font-medium text-status-warning tabular-nums">
                                        {blk.isFullDay
                                            ? "Seharian penuh"
                                            : `${formatMinuteHHMM(blk.startMinute)}–${formatMinuteHHMM(blk.endMinute)}`}
                                    </span>
                                </div>
                                <p className="text-muted-foreground">
                                    {BLOCK_REASON_LABELS[blk.reason]}
                                    {blk.note ? ` · ${blk.note}` : ""}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
