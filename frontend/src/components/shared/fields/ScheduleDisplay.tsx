"use client";

import { Clock } from "lucide-react";

interface ScheduleItem {
    dayOfWeek: number;
    openTime: string | Date;
    closeTime: string | Date;
    openMinute?: number;
    closeMinute?: number;
}

interface ScheduleDisplayProps {
    schedules: ScheduleItem[];
}

const DAYS = [
    { name: "Senin", value: 1 },
    { name: "Selasa", value: 2 },
    { name: "Rabu", value: 3 },
    { name: "Kamis", value: 4 },
    { name: "Jumat", value: 5 },
    { name: "Sabtu", value: 6 },
    { name: "Minggu", value: 0 },
];

/**
 * ScheduleDisplay Component
 *
 * Displays the weekly operating hours for a field or venue.
 * Formats time from ISO strings to readable hours.
 */
export function ScheduleDisplay({ schedules }: ScheduleDisplayProps) {
    const formatTime = (
        isoString: string | Date,
        minuteOverride?: number,
        isClose = false
    ) => {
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
            const hours = hoursNum.toString().padStart(2, "0");
            const minutes = minutesNum.toString().padStart(2, "0");
            return `${hours}:${minutes}`;
        } catch {
            return String(isoString);
        }
    };

    if (!schedules || schedules.length === 0) {
        return (
            <p className="text-sm text-muted-foreground italic">
                Belum ada jadwal untuk lapangan ini.
            </p>
        );
    }

    return (
        <div className="space-y-2">
            {DAYS.map((day) => {
                const schedule = schedules.find(
                    (s) => s.dayOfWeek === day.value
                );
                return (
                    <div
                        key={day.value}
                        className="flex items-center justify-between text-sm py-1 border-b border-muted last:border-0"
                    >
                        <span className="font-medium">{day.name}</span>
                        {schedule ? (
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Clock className="h-3.5 w-3.5" />
                                <span>
                                    {formatTime(
                                        schedule.openTime,
                                        schedule.openMinute
                                    )}{" "}
                                    -{" "}
                                    {formatTime(
                                        schedule.closeTime,
                                        schedule.closeMinute,
                                        true
                                    )}
                                </span>
                            </div>
                        ) : (
                            <span className="text-destructive font-medium uppercase text-[10px] tracking-wider">
                                Tutup
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
