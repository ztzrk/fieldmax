"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { VenueFormSchema } from "@/lib/schema/venue.schema";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
    FormControl,
    FormField,
    FormItem,
    FormMessage,
} from "@/components/ui/form";

const DAYS = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
];

/**
 * Sub-form component for managing venue operating hours.
 * Uses useFieldArray to handle weekly schedules dynamically.
 */
export function VenueScheduleForm() {
    const { control, watch, setValue } = useFormContext<VenueFormSchema>();
    const { fields, append, remove } = useFieldArray({
        control,
        name: "schedules",
    });

    const schedules = watch("schedules") || [];

    const handleDayToggle = (dayIndex: number, isChecked: boolean) => {
        if (isChecked) {
            // Add default schedule for this day
            const existingIndex = schedules.findIndex(
                (s) => s.dayOfWeek === dayIndex
            );
            if (existingIndex === -1) {
                append({
                    dayOfWeek: dayIndex,
                    openTime: "08:00",
                    closeTime: "22:00",
                });
            }
        } else {
            // Remove schedule for this day
            const indexToRemove = schedules.findIndex(
                (s) => s.dayOfWeek === dayIndex
            );
            if (indexToRemove !== -1) {
                remove(indexToRemove);
            }
        }
    };

    return (
        <div className="space-y-4 border p-4 rounded-md">
            <h3 className="font-medium">Jam Operasional</h3>
            <div className="space-y-2">
                {DAYS.map((dayName, dayIndex) => {
                    const scheduleIndex = schedules.findIndex(
                        (s) => s.dayOfWeek === dayIndex
                    );
                    const isOpen = scheduleIndex !== -1;

                    return (
                        <div
                            key={dayIndex}
                            className="flex flex-col space-y-2 md:flex-row md:items-center md:space-y-0 md:space-x-4"
                        >
                            <div className="w-32 flex items-center space-x-2">
                                <Checkbox
                                    checked={isOpen}
                                    onCheckedChange={(checked) =>
                                        handleDayToggle(
                                            dayIndex,
                                            checked as boolean
                                        )
                                    }
                                    id={`day-${dayIndex}`}
                                />
                                <Label htmlFor={`day-${dayIndex}`}>
                                    {dayName}
                                </Label>
                            </div>

                            {isOpen && (
                                <div className="flex items-center space-x-2">
                                    <FormField
                                        control={control}
                                        name={`schedules.${scheduleIndex}.openTime`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormControl>
                                                    <Input
                                                        type="time"
                                                        {...field}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <span>s/d</span>
                                    <FormField
                                        control={control}
                                        name={`schedules.${scheduleIndex}.closeTime`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <div className="flex items-center gap-1.5">
                                                    <FormControl>
                                                        <Input
                                                            type={
                                                                field.value ===
                                                                "24:00"
                                                                    ? "text"
                                                                    : "time"
                                                            }
                                                            {...field}
                                                            className="w-32"
                                                        />
                                                    </FormControl>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setValue(
                                                                `schedules.${scheduleIndex}.closeTime`,
                                                                field.value ===
                                                                    "24:00"
                                                                    ? "22:00"
                                                                    : "24:00",
                                                                {
                                                                    shouldDirty: true,
                                                                    shouldValidate: true,
                                                                }
                                                            )
                                                        }
                                                        className={`px-2 py-1.5 text-xs rounded-md border transition-colors ${
                                                            field.value ===
                                                            "24:00"
                                                                ? "bg-primary text-primary-foreground border-primary"
                                                                : "bg-muted/50 text-muted-foreground hover:text-foreground"
                                                        }`}
                                                        title="Tutup pukul 24:00 (tengah malam)"
                                                    >
                                                        24:00
                                                    </button>
                                                </div>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            )}
                            {!isOpen && (
                                <span className="text-muted-foreground text-sm">
                                    Closed
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
