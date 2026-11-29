"use client";

import { CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const WEEK_DAYS = [
    { short: "Sen", full: "Senin", value: 1 },
    { short: "Sel", full: "Selasa", value: 2 },
    { short: "Rab", full: "Rabu", value: 3 },
    { short: "Kam", full: "Kamis", value: 4 },
    { short: "Jum", full: "Jumat", value: 5 },
    { short: "Sab", full: "Sabtu", value: 6 },
    { short: "Min", full: "Minggu", value: 0 },
];

export interface WeeklyScheduleEntry {
    dayOfWeek: number;
    openTime: string | Date;
    closeTime: string | Date;
    openMinute?: number;
    closeMinute?: number;
}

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

interface WeeklyScheduleGridProps {
    schedules: WeeklyScheduleEntry[];
    badgeText?: string;
    emptyText?: string;
}

/**
 * WeeklyScheduleGrid Component
 *
 * Compact 7-day weekly operating hours grid that highlights today.
 */
export function WeeklyScheduleGrid({
    schedules,
    badgeText,
    emptyText = "Belum ada jadwal operasional yang diatur.",
}: WeeklyScheduleGridProps) {
    const todayDayOfWeek = new Date().getDay();

    return (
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
                {badgeText && (
                    <Badge
                        variant="outline"
                        className="rounded-full border-primary/30 bg-primary/5 text-primary text-xs font-medium"
                    >
                        {badgeText}
                    </Badge>
                )}
            </div>

            {schedules.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/50 p-6 text-sm text-muted-foreground">
                    {emptyText}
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
    );
}
