"use client";

import { useFormContext } from "react-hook-form";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Ban, Info, RotateCcw } from "lucide-react";
import {
    DEFAULT_REFUND_DEADLINE_HOURS,
    MAX_REFUND_DEADLINE_HOURS,
    MIN_REFUND_DEADLINE_HOURS,
    REFUND_DEADLINE_PRESETS,
    formatRefundDeadlineHours,
    formatRefundPolicyLabel,
    formatRefundPolicyShort,
} from "@/lib/refundPolicy";
import { cn } from "@/lib/utils";

interface RefundPolicyBadgeProps {
    isRefundable: boolean;
    deadlineHours?: number | null;
    source?: "FIELD" | "VENUE";
    showSource?: boolean;
    compact?: boolean;
    className?: string;
}

export function RefundPolicyBadge({
    isRefundable,
    deadlineHours,
    source,
    showSource = false,
    compact = false,
    className,
}: RefundPolicyBadgeProps) {
    return (
        <div
            className={cn(
                "inline-flex flex-wrap items-center gap-1.5",
                className
            )}
        >
            <Badge
                variant="outline"
                className={cn(
                    "font-medium gap-1",
                    isRefundable
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                )}
            >
                {isRefundable ? (
                    <RotateCcw className="h-3 w-3 shrink-0" />
                ) : (
                    <Ban className="h-3 w-3 shrink-0" />
                )}
                <span>
                    {compact
                        ? formatRefundPolicyShort(isRefundable, deadlineHours)
                        : formatRefundPolicyLabel(isRefundable, deadlineHours)}
                </span>
            </Badge>
            {showSource && source && (
                <Badge
                    variant="secondary"
                    className="text-[11px] font-normal px-1.5 py-0"
                >
                    {source === "FIELD" ? "Kustom" : "Ikut Venue"}
                </Badge>
            )}
        </div>
    );
}

export function VenueRefundPolicySection() {
    const {
        watch,
        setValue,
        formState: { errors },
    } = useFormContext();

    const isRefundable: boolean = watch("isRefundable") ?? true;
    const refundDeadlineHours: number =
        watch("refundDeadlineHours") ?? DEFAULT_REFUND_DEADLINE_HOURS;
    const deadlineError = errors?.refundDeadlineHours?.message as
        | string
        | undefined;

    return (
        <div className="rounded-lg border bg-muted/20 p-4 space-y-4">
            <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                    <Label
                        htmlFor="venue-is-refundable"
                        className="text-sm font-semibold flex items-center gap-1.5"
                    >
                        <RotateCcw className="h-4 w-4 text-primary" />
                        Kebijakan Refund Default Tempat Olahraga
                    </Label>
                    <p className="text-xs text-muted-foreground">
                        Berlaku otomatis untuk semua lapangan di tempat olahraga
                        ini, kecuali lapangan mengatur kebijakan khusus.
                    </p>
                </div>
                <Switch
                    id="venue-is-refundable"
                    checked={isRefundable}
                    onCheckedChange={(checked) => {
                        setValue("isRefundable", checked, {
                            shouldDirty: true,
                            shouldValidate: true,
                        });
                        if (
                            checked &&
                            (!refundDeadlineHours || refundDeadlineHours < 1)
                        ) {
                            setValue(
                                "refundDeadlineHours",
                                DEFAULT_REFUND_DEADLINE_HOURS,
                                { shouldDirty: true, shouldValidate: true }
                            );
                        }
                    }}
                />
            </div>

            {isRefundable ? (
                <div className="space-y-3 pt-1 border-t">
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="venue-refund-deadline"
                            className="text-xs font-medium"
                        >
                            Batas Waktu Pengajuan Refund (jam sebelum jadwal
                            main)
                        </Label>
                        <div className="flex flex-wrap gap-1.5">
                            {REFUND_DEADLINE_PRESETS.map((preset) => (
                                <Button
                                    key={preset}
                                    type="button"
                                    size="sm"
                                    variant={
                                        Number(refundDeadlineHours) === preset
                                            ? "default"
                                            : "outline"
                                    }
                                    className="h-7 px-2.5 text-xs"
                                    onClick={() =>
                                        setValue(
                                            "refundDeadlineHours",
                                            preset,
                                            {
                                                shouldDirty: true,
                                                shouldValidate: true,
                                            }
                                        )
                                    }
                                >
                                    {preset} jam
                                </Button>
                            ))}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                            <Input
                                id="venue-refund-deadline"
                                type="number"
                                min={MIN_REFUND_DEADLINE_HOURS}
                                max={MAX_REFUND_DEADLINE_HOURS}
                                value={refundDeadlineHours ?? ""}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    setValue(
                                        "refundDeadlineHours",
                                        raw === "" ? "" : Number(raw),
                                        {
                                            shouldDirty: true,
                                            shouldValidate: true,
                                        }
                                    );
                                }}
                                className="w-28 h-9"
                            />
                            <span className="text-xs text-muted-foreground">
                                jam sebelum main (1–720 jam)
                                {Number(refundDeadlineHours) >= 1 && (
                                    <>
                                        {" "}
                                        ·{" "}
                                        <span className="font-medium text-foreground">
                                            {formatRefundDeadlineHours(
                                                Number(refundDeadlineHours)
                                            )}
                                        </span>
                                    </>
                                )}
                            </span>
                        </div>
                        {deadlineError && (
                            <p className="text-xs text-destructive">
                                {deadlineError}
                            </p>
                        )}
                    </div>
                </div>
            ) : (
                <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    <Info className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                        Pelanggan tidak dapat membatalkan/mengajukan refund
                        untuk pesanan yang sudah lunas. Pembatalan sepihak oleh
                        Mitra tetap wajib refund 100%.
                    </span>
                </div>
            )}
        </div>
    );
}

interface FieldRefundPolicySectionProps {
    venuePolicy?: {
        isRefundable?: boolean;
        refundDeadlineHours?: number;
    } | null;
}

export function FieldRefundPolicySection({
    venuePolicy,
}: FieldRefundPolicySectionProps) {
    const {
        watch,
        setValue,
        formState: { errors },
    } = useFormContext();

    const fieldIsRefundable: boolean | null | undefined = watch("isRefundable");
    const fieldDeadlineHours: number | null | undefined = watch(
        "refundDeadlineHours"
    );
    const deadlineError = errors?.refundDeadlineHours?.message as
        | string
        | undefined;

    const inheritVenue =
        fieldIsRefundable === null || fieldIsRefundable === undefined;

    const venueRefundable = venuePolicy?.isRefundable ?? true;
    const venueDeadline =
        venuePolicy?.refundDeadlineHours ?? DEFAULT_REFUND_DEADLINE_HOURS;

    const handleInheritChange = (checked: boolean) => {
        if (checked) {
            setValue("isRefundable", null, {
                shouldDirty: true,
                shouldValidate: true,
            });
            setValue("refundDeadlineHours", null, {
                shouldDirty: true,
                shouldValidate: true,
            });
        } else {
            setValue("isRefundable", venueRefundable, {
                shouldDirty: true,
                shouldValidate: true,
            });
            setValue(
                "refundDeadlineHours",
                venueRefundable ? venueDeadline : null,
                {
                    shouldDirty: true,
                    shouldValidate: true,
                }
            );
        }
    };

    return (
        <div className="rounded-lg border bg-muted/20 p-4 space-y-4">
            <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                    <Label
                        htmlFor="field-inherit-refund"
                        className="text-sm font-semibold flex items-center gap-1.5"
                    >
                        <RotateCcw className="h-4 w-4 text-primary" />
                        Kebijakan Refund Lapangan
                    </Label>
                    <p className="text-xs text-muted-foreground">
                        Gunakan kebijakan default Tempat Olahraga atau atur
                        khusus untuk lapangan ini.
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <Label
                        htmlFor="field-inherit-refund"
                        className="text-xs text-muted-foreground cursor-pointer"
                    >
                        Ikuti Venue
                    </Label>
                    <Switch
                        id="field-inherit-refund"
                        checked={inheritVenue}
                        onCheckedChange={handleInheritChange}
                    />
                </div>
            </div>

            {inheritVenue ? (
                <div className="rounded-md border bg-background/80 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">
                        Mengikuti kebijakan Venue saat ini:
                    </span>
                    <RefundPolicyBadge
                        isRefundable={venueRefundable}
                        deadlineHours={venueDeadline}
                    />
                </div>
            ) : (
                <div className="space-y-3 pt-2 border-t">
                    <div className="flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                            <Label
                                htmlFor="field-custom-refundable"
                                className="text-xs font-medium"
                            >
                                Izinkan Pembatalan & Refund (Kustom)
                            </Label>
                            <p className="text-[11px] text-muted-foreground">
                                Menggantikan kebijakan default Venue khusus
                                untuk lapangan ini.
                            </p>
                        </div>
                        <Switch
                            id="field-custom-refundable"
                            checked={Boolean(fieldIsRefundable)}
                            onCheckedChange={(checked) => {
                                setValue("isRefundable", checked, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                });
                                if (checked) {
                                    setValue(
                                        "refundDeadlineHours",
                                        fieldDeadlineHours || venueDeadline,
                                        {
                                            shouldDirty: true,
                                            shouldValidate: true,
                                        }
                                    );
                                } else {
                                    setValue("refundDeadlineHours", null, {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                    });
                                }
                            }}
                        />
                    </div>

                    {fieldIsRefundable ? (
                        <div className="space-y-2">
                            <Label
                                htmlFor="field-refund-deadline"
                                className="text-xs font-medium"
                            >
                                Batas Waktu Pengajuan Refund (jam sebelum main)
                            </Label>
                            <div className="flex flex-wrap gap-1.5">
                                {REFUND_DEADLINE_PRESETS.map((preset) => (
                                    <Button
                                        key={preset}
                                        type="button"
                                        size="sm"
                                        variant={
                                            Number(fieldDeadlineHours) ===
                                            preset
                                                ? "default"
                                                : "outline"
                                        }
                                        className="h-7 px-2.5 text-xs"
                                        onClick={() =>
                                            setValue(
                                                "refundDeadlineHours",
                                                preset,
                                                {
                                                    shouldDirty: true,
                                                    shouldValidate: true,
                                                }
                                            )
                                        }
                                    >
                                        {preset} jam
                                    </Button>
                                ))}
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                                <Input
                                    id="field-refund-deadline"
                                    type="number"
                                    min={MIN_REFUND_DEADLINE_HOURS}
                                    max={MAX_REFUND_DEADLINE_HOURS}
                                    value={fieldDeadlineHours ?? ""}
                                    onChange={(e) => {
                                        const raw = e.target.value;
                                        setValue(
                                            "refundDeadlineHours",
                                            raw === "" ? null : Number(raw),
                                            {
                                                shouldDirty: true,
                                                shouldValidate: true,
                                            }
                                        );
                                    }}
                                    className="w-28 h-9"
                                />
                                <span className="text-xs text-muted-foreground">
                                    jam sebelum main (1–720 jam)
                                    {Number(fieldDeadlineHours) >= 1 && (
                                        <>
                                            {" "}
                                            ·{" "}
                                            <span className="font-medium text-foreground">
                                                {formatRefundDeadlineHours(
                                                    Number(fieldDeadlineHours)
                                                )}
                                            </span>
                                        </>
                                    )}
                                </span>
                            </div>
                            {deadlineError && (
                                <p className="text-xs text-destructive">
                                    {deadlineError}
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                            <Info className="h-4 w-4 shrink-0 mt-0.5" />
                            <span>
                                Lapangan ini diatur Non-Refundable untuk
                                pembatalan oleh pelanggan. Pembatalan sepihak
                                oleh Mitra tetap wajib refund 100%.
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
