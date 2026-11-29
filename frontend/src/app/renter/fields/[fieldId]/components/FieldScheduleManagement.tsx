"use client";

import { useState } from "react";
import {
    FieldBlockResponse,
    FieldDetailResponseSchema,
    FieldPricingRuleResponse,
    FieldScheduleItem,
} from "@/lib/schema/field.schema";
import {
    useCreateFieldBlock,
    useCreatePricingRule,
    useDeleteFieldBlock,
    useDeletePricingRule,
    useUpdatePricingRule,
    useUpsertFieldSchedules,
} from "@/hooks/useFields";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    CalendarOff,
    Clock,
    Edit2,
    Plus,
    RotateCcw,
    Tag,
    Trash2,
} from "lucide-react";
import { format } from "date-fns";

const DAYS_OF_WEEK = [
    { value: 1, label: "Senin", short: "Sen" },
    { value: 2, label: "Selasa", short: "Sel" },
    { value: 3, label: "Rabu", short: "Rab" },
    { value: 4, label: "Kamis", short: "Kam" },
    { value: 5, label: "Jumat", short: "Jum" },
    { value: 6, label: "Sabtu", short: "Sab" },
    { value: 0, label: "Minggu", short: "Min" },
];

const BLOCK_REASON_LABELS: Record<
    string,
    { label: string; className: string }
> = {
    MAINTENANCE: {
        label: "Maintenance",
        className:
            "bg-amber-500/10 text-amber-700 border-amber-200 dark:text-amber-300 dark:border-amber-900/50",
    },
    HOLIDAY: {
        label: "Hari Libur",
        className:
            "bg-red-500/10 text-red-700 border-red-200 dark:text-red-300 dark:border-red-900/50",
    },
    TOURNAMENT: {
        label: "Turnamen / Event",
        className:
            "bg-purple-500/10 text-purple-700 border-purple-200 dark:text-purple-300 dark:border-purple-900/50",
    },
    WALK_IN: {
        label: "Booking Offline",
        className:
            "bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-300 dark:border-blue-900/50",
    },
    OTHER: {
        label: "Lainnya",
        className: "bg-muted text-muted-foreground border-border",
    },
};

function minutesToHHMM(minutes: number): string {
    const h = Math.floor(minutes / 60)
        .toString()
        .padStart(2, "0");
    const m = (minutes % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
}

function scheduleToHHMM(
    isoOrStr: string | Date,
    minuteVal?: number,
    isClose = false
): string {
    if (minuteVal !== undefined && minuteVal > 0) {
        return minutesToHHMM(minuteVal);
    }
    const str =
        isoOrStr instanceof Date ? isoOrStr.toISOString() : String(isoOrStr);
    if (!str.includes("T")) return str;
    const d = new Date(str);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    if (isClose && h === 0 && m === 0) return "24:00";
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

function formatDaysLabel(days: number[]): string {
    const sorted = [...days].sort((a, b) => a - b);
    if (sorted.length === 7) return "Setiap Hari";
    if (
        sorted.length === 5 &&
        [1, 2, 3, 4, 5].every((d, i) => sorted[i] === d)
    ) {
        return "Weekday (Sen–Jum)";
    }
    if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) {
        return "Weekend (Sab–Min)";
    }
    return DAYS_OF_WEEK.filter((d) => sorted.includes(d.value))
        .map((d) => d.short)
        .join(", ");
}

interface FieldScheduleManagementProps {
    field: FieldDetailResponseSchema;
}

export function FieldScheduleManagement({
    field,
}: FieldScheduleManagementProps) {
    const hasCustomSchedule = (field.schedules?.length ?? 0) > 0;
    const initialScheduleSource = hasCustomSchedule
        ? field.schedules || []
        : field.venue.schedules || [];

    const [draftSchedules, setDraftSchedules] = useState<FieldScheduleItem[]>(
        () =>
            initialScheduleSource.map((s) => ({
                dayOfWeek: s.dayOfWeek,
                openTime: scheduleToHHMM(s.openTime, s.openMinute, false),
                closeTime: scheduleToHHMM(s.closeTime, s.closeMinute, true),
            }))
    );

    const { mutate: upsertSchedules, isPending: isSavingSchedules } =
        useUpsertFieldSchedules(field.id);
    const { mutate: createBlock, isPending: isCreatingBlock } =
        useCreateFieldBlock(field.id);
    const { mutate: deleteBlock, isPending: isDeletingBlock } =
        useDeleteFieldBlock(field.id);
    const { mutate: createPricingRule, isPending: isCreatingRule } =
        useCreatePricingRule(field.id);
    const { mutate: updatePricingRule, isPending: isUpdatingRule } =
        useUpdatePricingRule(field.id);
    const { mutate: deletePricingRule } = useDeletePricingRule(field.id);

    // Block dialog state
    const todayStr = format(new Date(), "yyyy-MM-dd");
    const [blockDialogOpen, setBlockDialogOpen] = useState(false);
    const [blockStartDate, setBlockStartDate] = useState(todayStr);
    const [blockEndDate, setBlockEndDate] = useState(todayStr);
    const [blockIsFullDay, setBlockIsFullDay] = useState(true);
    const [blockStartTime, setBlockStartTime] = useState("08:00");
    const [blockEndTime, setBlockEndTime] = useState("12:00");
    const [blockReason, setBlockReason] = useState<
        "MAINTENANCE" | "HOLIDAY" | "TOURNAMENT" | "WALK_IN" | "OTHER"
    >("MAINTENANCE");
    const [blockNote, setBlockNote] = useState("");

    // Pricing rule dialog state
    const [ruleDialogOpen, setRuleDialogOpen] = useState(false);
    const [editingRule, setEditingRule] =
        useState<FieldPricingRuleResponse | null>(null);
    const [ruleName, setRuleName] = useState("");
    const [ruleDays, setRuleDays] = useState<number[]>([1, 2, 3, 4, 5]);
    const [ruleStartTime, setRuleStartTime] = useState("18:00");
    const [ruleEndTime, setRuleEndTime] = useState("24:00");
    const [rulePrice, setRulePrice] = useState<string>(
        String(field.pricePerHour)
    );
    const [rulePriority, setRulePriority] = useState<string>("1");
    const [ruleActive, setRuleActive] = useState(true);

    const handleToggleDay = (dayValue: number, checked: boolean) => {
        if (checked) {
            if (!draftSchedules.some((s) => s.dayOfWeek === dayValue)) {
                setDraftSchedules((prev) => [
                    ...prev,
                    { dayOfWeek: dayValue, openTime: "08:00", closeTime: "22:00" },
                ]);
            }
        } else {
            setDraftSchedules((prev) =>
                prev.filter((s) => s.dayOfWeek !== dayValue)
            );
        }
    };

    const handleScheduleTimeChange = (
        dayValue: number,
        key: "openTime" | "closeTime",
        val: string
    ) => {
        setDraftSchedules((prev) =>
            prev.map((s) =>
                s.dayOfWeek === dayValue ? { ...s, [key]: val } : s
            )
        );
    };

    const handleSaveSchedules = () => {
        upsertSchedules({ schedules: draftSchedules });
    };

    const handleResetToVenueSchedule = () => {
        upsertSchedules(
            { schedules: [] },
            {
                onSuccess: () => {
                    const venueDefaults = (field.venue.schedules || []).map(
                        (s) => ({
                            dayOfWeek: s.dayOfWeek,
                            openTime: scheduleToHHMM(
                                s.openTime,
                                s.openMinute,
                                false
                            ),
                            closeTime: scheduleToHHMM(
                                s.closeTime,
                                s.closeMinute,
                                true
                            ),
                        })
                    );
                    setDraftSchedules(venueDefaults);
                },
            }
        );
    };

    const openNewRuleDialog = () => {
        setEditingRule(null);
        setRuleName("");
        setRuleDays([1, 2, 3, 4, 5]);
        setRuleStartTime("18:00");
        setRuleEndTime("24:00");
        setRulePrice(String(field.pricePerHour));
        setRulePriority("1");
        setRuleActive(true);
        setRuleDialogOpen(true);
    };

    const openEditRuleDialog = (rule: FieldPricingRuleResponse) => {
        setEditingRule(rule);
        setRuleName(rule.name);
        setRuleDays(rule.daysOfWeek);
        setRuleStartTime(minutesToHHMM(rule.startMinute));
        setRuleEndTime(minutesToHHMM(rule.endMinute));
        setRulePrice(String(rule.pricePerHour));
        setRulePriority(String(rule.priority));
        setRuleActive(rule.isActive);
        setRuleDialogOpen(true);
    };

    const handleSubmitRule = () => {
        const payload = {
            name: ruleName.trim(),
            daysOfWeek: ruleDays,
            startTime: ruleStartTime,
            endTime: ruleEndTime,
            pricePerHour: Number(rulePrice),
            priority: Number(rulePriority) || 0,
            isActive: ruleActive,
        };

        if (editingRule) {
            updatePricingRule(
                { ruleId: editingRule.id, data: payload },
                { onSuccess: () => setRuleDialogOpen(false) }
            );
        } else {
            createPricingRule(payload, {
                onSuccess: () => setRuleDialogOpen(false),
            });
        }
    };

    const handleSubmitBlock = () => {
        createBlock(
            {
                startDate: blockStartDate,
                endDate: blockEndDate || blockStartDate,
                isFullDay: blockIsFullDay,
                ...(blockIsFullDay
                    ? {}
                    : { startTime: blockStartTime, endTime: blockEndTime }),
                reason: blockReason,
                note: blockNote.trim() || undefined,
            },
            {
                onSuccess: () => {
                    setBlockDialogOpen(false);
                    setBlockNote("");
                },
            }
        );
    };

    const blocks: FieldBlockResponse[] = field.blocks || [];
    const pricingRules: FieldPricingRuleResponse[] = field.pricingRules || [];

    return (
        <div className="space-y-6">
            {/* 1. Blokir / Maintenance Lapangan */}
            <Card className="rounded-2xl border-border/70 shadow-sm">
                <CardHeader className="pb-4 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <CalendarOff className="h-5 w-5 text-primary" />
                            Blokir Jadwal &amp; Maintenance
                        </CardTitle>
                        <CardDescription>
                            Tutup lapangan ini pada tanggal atau jam tertentu
                            (mis. maintenance, libur, atau booking offline)
                            tanpa memengaruhi lapangan lain.
                        </CardDescription>
                    </div>
                    <Button
                        size="sm"
                        onClick={() => setBlockDialogOpen(true)}
                        className="rounded-xl gap-1.5 shrink-0"
                    >
                        <Plus className="h-4 w-4" />
                        Tambah Blokir
                    </Button>
                </CardHeader>
                <CardContent className="pt-5">
                    {blocks.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground bg-muted/10">
                            Belum ada jadwal blokir atau maintenance mendatang
                            untuk lapangan ini.
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {blocks.map((blk) => {
                                const meta =
                                    BLOCK_REASON_LABELS[blk.reason] ??
                                    BLOCK_REASON_LABELS.OTHER;
                                return (
                                    <div
                                        key={blk.id}
                                        className="rounded-xl border border-border/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge
                                                    variant="outline"
                                                    className={meta.className}
                                                >
                                                    {meta.label}
                                                </Badge>
                                                <span className="font-semibold text-sm">
                                                    {formatDate(blk.blockDate)}
                                                </span>
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {blk.isFullDay
                                                        ? "Seharian Penuh"
                                                        : `${minutesToHHMM(blk.startMinute)} – ${minutesToHHMM(blk.endMinute)}`}
                                                </span>
                                            </div>
                                            {blk.note && (
                                                <p className="text-xs text-muted-foreground">
                                                    {blk.note}
                                                </p>
                                            )}
                                        </div>

                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    disabled={isDeletingBlock}
                                                    className="text-destructive hover:text-destructive hover:bg-destructive/10 self-start sm:self-center"
                                                >
                                                    <Trash2 className="h-4 w-4 mr-1" />
                                                    Hapus
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>
                                                        Hapus Blokir Jadwal?
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Slot pada{" "}
                                                        {formatDate(
                                                            blk.blockDate
                                                        )}{" "}
                                                        akan dibuka kembali
                                                        untuk pemesanan online.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>
                                                        Batal
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        onClick={() =>
                                                            deleteBlock(blk.id)
                                                        }
                                                    >
                                                        Ya, Buka Kembali
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* 2. Aturan Tarif Dinamis */}
            <Card className="rounded-2xl border-border/70 shadow-sm">
                <CardHeader className="pb-4 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Tag className="h-5 w-5 text-primary" />
                            Tarif Dinamis (Weekday / Weekend / Jam Malam)
                        </CardTitle>
                        <CardDescription>
                            Atur tarif khusus per rentang hari dan jam. Jam yang
                            tidak tercakup aturan akan memakai tarif dasar (
                            {formatCurrency(field.pricePerHour)}/jam).
                        </CardDescription>
                    </div>
                    <Button
                        size="sm"
                        onClick={openNewRuleDialog}
                        className="rounded-xl gap-1.5 shrink-0"
                    >
                        <Plus className="h-4 w-4" />
                        Tambah Tarif
                    </Button>
                </CardHeader>
                <CardContent className="pt-5">
                    {pricingRules.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground bg-muted/10">
                            Belum ada aturan tarif khusus. Seluruh jam memakai
                            tarif dasar {formatCurrency(field.pricePerHour)}
                            /jam.
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {pricingRules.map((rule) => (
                                <div
                                    key={rule.id}
                                    className="rounded-xl border border-border/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold text-sm">
                                                {rule.name}
                                            </span>
                                            <Badge
                                                variant={
                                                    rule.isActive
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                className="text-[11px]"
                                            >
                                                {rule.isActive
                                                    ? "Aktif"
                                                    : "Nonaktif"}
                                            </Badge>
                                            <span className="text-[11px] text-muted-foreground">
                                                Prioritas: {rule.priority}
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {formatDaysLabel(rule.daysOfWeek)}{" "}
                                            &middot;{" "}
                                            <span className="tabular-nums font-medium text-foreground">
                                                {minutesToHHMM(
                                                    rule.startMinute
                                                )}{" "}
                                                –{" "}
                                                {minutesToHHMM(rule.endMinute)}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <span className="font-bold text-primary tabular-nums">
                                            {formatCurrency(rule.pricePerHour)}
                                            <span className="text-xs font-normal text-muted-foreground">
                                                /jam
                                            </span>
                                        </span>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() =>
                                                openEditRuleDialog(rule)
                                            }
                                        >
                                            <Edit2 className="h-4 w-4" />
                                        </Button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-destructive hover:text-destructive"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>
                                                        Hapus Aturan Tarif?
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Aturan tarif &ldquo;
                                                        {rule.name}&rdquo; akan
                                                        dihapus permanen.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>
                                                        Batal
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        onClick={() =>
                                                            deletePricingRule(
                                                                rule.id
                                                            )
                                                        }
                                                    >
                                                        Hapus
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* 3. Jam Operasional Khusus Lapangan */}
            <Card className="rounded-2xl border-border/70 shadow-sm">
                <CardHeader className="pb-4 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Clock className="h-5 w-5 text-primary" />
                                Jam Operasional Lapangan
                            </CardTitle>
                            <Badge variant="outline">
                                {hasCustomSchedule
                                    ? "Khusus Lapangan"
                                    : "Mengikuti Venue"}
                            </Badge>
                        </div>
                        <CardDescription className="mt-1">
                            Sesuaikan jam buka khusus lapangan ini (opsional),
                            misalnya lapangan outdoor tutup lebih awal daripada
                            jam operasional venue.
                        </CardDescription>
                    </div>
                    {hasCustomSchedule && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleResetToVenueSchedule}
                            disabled={isSavingSchedules}
                            className="rounded-xl gap-1.5 shrink-0"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Ikuti Jadwal Venue
                        </Button>
                    )}
                </CardHeader>
                <CardContent className="pt-5 space-y-4">
                    <div className="space-y-2.5">
                        {DAYS_OF_WEEK.map((day) => {
                            const entry = draftSchedules.find(
                                (s) => s.dayOfWeek === day.value
                            );
                            const isOpen = !!entry;

                            return (
                                <div
                                    key={day.value}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border/50 p-3"
                                >
                                    <div className="flex items-center gap-2.5 min-w-[130px]">
                                        <Checkbox
                                            id={`field-day-${day.value}`}
                                            checked={isOpen}
                                            onCheckedChange={(checked) =>
                                                handleToggleDay(
                                                    day.value,
                                                    Boolean(checked)
                                                )
                                            }
                                        />
                                        <Label
                                            htmlFor={`field-day-${day.value}`}
                                            className="font-medium cursor-pointer"
                                        >
                                            {day.label}
                                        </Label>
                                    </div>

                                    {isOpen && entry ? (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Input
                                                type="time"
                                                value={entry.openTime}
                                                onChange={(e) =>
                                                    handleScheduleTimeChange(
                                                        day.value,
                                                        "openTime",
                                                        e.target.value
                                                    )
                                                }
                                                className="w-32"
                                            />
                                            <span className="text-xs text-muted-foreground">
                                                s/d
                                            </span>
                                            <Input
                                                type={
                                                    entry.closeTime === "24:00"
                                                        ? "text"
                                                        : "time"
                                                }
                                                value={entry.closeTime}
                                                onChange={(e) =>
                                                    handleScheduleTimeChange(
                                                        day.value,
                                                        "closeTime",
                                                        e.target.value
                                                    )
                                                }
                                                className="w-32"
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    entry.closeTime === "24:00"
                                                        ? "default"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    handleScheduleTimeChange(
                                                        day.value,
                                                        "closeTime",
                                                        entry.closeTime ===
                                                            "24:00"
                                                            ? "22:00"
                                                            : "24:00"
                                                    )
                                                }
                                                className="text-xs h-9"
                                            >
                                                24:00
                                            </Button>
                                        </div>
                                    ) : (
                                        <span className="text-sm text-muted-foreground">
                                            Tutup
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex justify-end pt-2">
                        <Button
                            onClick={handleSaveSchedules}
                            disabled={isSavingSchedules}
                            className="rounded-xl"
                        >
                            {isSavingSchedules
                                ? "Menyimpan..."
                                : "Simpan Jadwal Khusus Lapangan"}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Dialog: Create Block / Maintenance */}
            <Dialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Tambah Blokir / Maintenance</DialogTitle>
                        <DialogDescription>
                            Lapangan akan otomatis ditutup pada rentang waktu
                            yang dipilih. Jika ada booking aktif yang bentrok,
                            sistem akan menolak untuk mencegah konflik.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Tanggal Mulai</Label>
                                <Input
                                    type="date"
                                    min={todayStr}
                                    value={blockStartDate}
                                    onChange={(e) => {
                                        setBlockStartDate(e.target.value);
                                        if (blockEndDate < e.target.value) {
                                            setBlockEndDate(e.target.value);
                                        }
                                    }}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Akhir</Label>
                                <Input
                                    type="date"
                                    min={blockStartDate}
                                    value={blockEndDate}
                                    onChange={(e) =>
                                        setBlockEndDate(e.target.value)
                                    }
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border p-3">
                            <div>
                                <p className="text-sm font-medium">
                                    Blokir Seharian Penuh
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Matikan jika hanya ingin menutup jam tertentu
                                </p>
                            </div>
                            <Switch
                                checked={blockIsFullDay}
                                onCheckedChange={setBlockIsFullDay}
                            />
                        </div>

                        {!blockIsFullDay && (
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label>Jam Mulai</Label>
                                    <Input
                                        type="time"
                                        value={blockStartTime}
                                        onChange={(e) =>
                                            setBlockStartTime(e.target.value)
                                        }
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Jam Selesai</Label>
                                    <div className="flex gap-1.5">
                                        <Input
                                            type={
                                                blockEndTime === "24:00"
                                                    ? "text"
                                                    : "time"
                                            }
                                            value={blockEndTime}
                                            onChange={(e) =>
                                                setBlockEndTime(e.target.value)
                                            }
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={
                                                blockEndTime === "24:00"
                                                    ? "default"
                                                    : "outline"
                                            }
                                            onClick={() =>
                                                setBlockEndTime(
                                                    blockEndTime === "24:00"
                                                        ? "22:00"
                                                        : "24:00"
                                                )
                                            }
                                        >
                                            24:00
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label>Alasan Blokir</Label>
                            <Select
                                value={blockReason}
                                onValueChange={(v: any) => setBlockReason(v)}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="MAINTENANCE">
                                        Maintenance / Perbaikan
                                    </SelectItem>
                                    <SelectItem value="HOLIDAY">
                                        Hari Libur
                                    </SelectItem>
                                    <SelectItem value="TOURNAMENT">
                                        Turnamen / Event
                                    </SelectItem>
                                    <SelectItem value="WALK_IN">
                                        Booking Offline / Walk-in
                                    </SelectItem>
                                    <SelectItem value="OTHER">
                                        Lainnya
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Catatan (Opsional)</Label>
                            <Textarea
                                value={blockNote}
                                onChange={(e) => setBlockNote(e.target.value)}
                                placeholder="Contoh: Penggantian rumput sintetis & pengecatan garis..."
                                rows={2}
                                maxLength={500}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setBlockDialogOpen(false)}
                            disabled={isCreatingBlock}
                        >
                            Batal
                        </Button>
                        <Button
                            onClick={handleSubmitBlock}
                            disabled={isCreatingBlock}
                        >
                            {isCreatingBlock ? "Menyimpan..." : "Simpan Blokir"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog: Create / Edit Pricing Rule */}
            <Dialog open={ruleDialogOpen} onOpenChange={setRuleDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {editingRule
                                ? "Edit Aturan Tarif"
                                : "Tambah Aturan Tarif Dinamis"}
                        </DialogTitle>
                        <DialogDescription>
                            Aturan dengan prioritas lebih tinggi akan
                            diprioritaskan jika beberapa aturan berlaku pada jam
                            yang sama.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Nama Aturan</Label>
                            <Input
                                value={ruleName}
                                onChange={(e) => setRuleName(e.target.value)}
                                placeholder="Contoh: Weekday Jam Malam / Weekend Prime Time"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label>Hari Berlaku</Label>
                                <div className="flex gap-1.5">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() =>
                                            setRuleDays([1, 2, 3, 4, 5])
                                        }
                                    >
                                        Weekday
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() => setRuleDays([0, 6])}
                                    >
                                        Weekend
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() =>
                                            setRuleDays([0, 1, 2, 3, 4, 5, 6])
                                        }
                                    >
                                        Semua
                                    </Button>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {DAYS_OF_WEEK.map((d) => {
                                    const active = ruleDays.includes(d.value);
                                    return (
                                        <button
                                            key={d.value}
                                            type="button"
                                            onClick={() =>
                                                setRuleDays((prev) =>
                                                    active
                                                        ? prev.filter(
                                                              (x) =>
                                                                  x !== d.value
                                                          )
                                                        : [...prev, d.value]
                                                )
                                            }
                                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                                active
                                                    ? "bg-primary text-primary-foreground border-primary"
                                                    : "bg-background hover:bg-muted border-border"
                                            }`}
                                        >
                                            {d.short}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Jam Mulai</Label>
                                <Input
                                    type="time"
                                    value={ruleStartTime}
                                    onChange={(e) =>
                                        setRuleStartTime(e.target.value)
                                    }
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jam Selesai</Label>
                                <div className="flex gap-1.5">
                                    <Input
                                        type={
                                            ruleEndTime === "24:00"
                                                ? "text"
                                                : "time"
                                        }
                                        value={ruleEndTime}
                                        onChange={(e) =>
                                            setRuleEndTime(e.target.value)
                                        }
                                    />
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            ruleEndTime === "24:00"
                                                ? "default"
                                                : "outline"
                                        }
                                        onClick={() =>
                                            setRuleEndTime(
                                                ruleEndTime === "24:00"
                                                    ? "22:00"
                                                    : "24:00"
                                            )
                                        }
                                    >
                                        24:00
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Tarif per Jam (Rp)</Label>
                                <Input
                                    type="number"
                                    min={0}
                                    step={5000}
                                    value={rulePrice}
                                    onChange={(e) =>
                                        setRulePrice(e.target.value)
                                    }
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Prioritas (0–100)</Label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={rulePriority}
                                    onChange={(e) =>
                                        setRulePriority(e.target.value)
                                    }
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border p-3">
                            <Label>Status Aturan Aktif</Label>
                            <Switch
                                checked={ruleActive}
                                onCheckedChange={setRuleActive}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setRuleDialogOpen(false)}
                            disabled={isCreatingRule || isUpdatingRule}
                        >
                            Batal
                        </Button>
                        <Button
                            onClick={handleSubmitRule}
                            disabled={
                                !ruleName.trim() ||
                                ruleDays.length === 0 ||
                                isCreatingRule ||
                                isUpdatingRule
                            }
                        >
                            {isCreatingRule || isUpdatingRule
                                ? "Menyimpan..."
                                : "Simpan Aturan"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
