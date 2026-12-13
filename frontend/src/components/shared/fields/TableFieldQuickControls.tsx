"use client";

import { useState } from "react";
import { Loader2, Pencil, RotateCcw, Info } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { RefundPolicyBadge } from "@/components/shared/RefundPolicyFields";
import { useToggleFieldClosure, useUpdateField } from "@/hooks/useFields";
import {
    DEFAULT_REFUND_DEADLINE_HOURS,
    MAX_REFUND_DEADLINE_HOURS,
    MIN_REFUND_DEADLINE_HOURS,
    REFUND_DEADLINE_PRESETS,
    formatRefundDeadlineHours,
    resolveFieldRefundPolicy,
} from "@/lib/refundPolicy";
import { cn } from "@/lib/utils";

interface TableFieldClosureSwitchProps {
    fieldId: string;
    fieldName: string;
    isClosed: boolean;
}

/**
 * Inline table switch to open or close a field directly from Renter tables,
 * guarded by a confirmation AlertDialog to avoid accidental toggling.
 */
export function TableFieldClosureSwitch({
    fieldId,
    fieldName,
    isClosed,
}: TableFieldClosureSwitchProps) {
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [pendingNextClosed, setPendingNextClosed] = useState(isClosed);
    const { mutateAsync: toggleClosure, isPending } =
        useToggleFieldClosure(fieldId);

    const handleCheckedChange = (nextOpen: boolean) => {
        setPendingNextClosed(!nextOpen);
        setConfirmOpen(true);
    };

    const handleConfirm = async () => {
        try {
            await toggleClosure(pendingNextClosed);
            toast.success(
                pendingNextClosed
                    ? `Lapangan "${fieldName}" berhasil ditutup.`
                    : `Lapangan "${fieldName}" berhasil dibuka kembali.`
            );
        } catch {
            toast.error("Gagal memperbarui ketersediaan lapangan.");
        } finally {
            setConfirmOpen(false);
        }
    };

    return (
        <>
            <div className="inline-flex items-center justify-center gap-2">
                <Switch
                    checked={!isClosed}
                    onCheckedChange={handleCheckedChange}
                    disabled={isPending}
                    aria-label={`Ubah ketersediaan ${fieldName}`}
                />
                <span
                    className={cn(
                        "text-xs font-medium min-w-[38px] text-left",
                        isClosed
                            ? "text-destructive"
                            : "text-emerald-600 dark:text-emerald-400"
                    )}
                >
                    {isPending ? "..." : isClosed ? "Tutup" : "Buka"}
                </span>
            </div>

            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {pendingNextClosed
                                ? `Tutup "${fieldName}"?`
                                : `Buka "${fieldName}"?`}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {pendingNextClosed
                                ? "Lapangan tidak akan menerima pemesanan baru selama statusnya ditutup."
                                : "Lapangan akan aktif kembali dan dapat dipesan pelanggan sesuai jadwal operasional."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isPending}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleConfirm}
                            disabled={isPending}
                        >
                            {isPending && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Konfirmasi
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

export interface QuickRefundFieldTarget {
    id: string;
    name: string;
    isRefundable?: boolean | null;
    refundDeadlineHours?: number | null;
    effectiveIsRefundable?: boolean;
    effectiveRefundDeadlineHours?: number;
    refundPolicySource?: "FIELD" | "VENUE";
    venue?: {
        name?: string;
        isRefundable?: boolean;
        refundDeadlineHours?: number;
    } | null;
}

interface QuickFieldRefundDialogProps {
    field: QuickRefundFieldTarget;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    fallbackVenuePolicy?: {
        name?: string;
        isRefundable?: boolean;
        refundDeadlineHours?: number;
    } | null;
}

/**
 * Quick-edit dialog for updating a field's refund policy (inherit Venue vs custom)
 * directly from the Renter fields table without navigating to the detail page.
 */
export function QuickFieldRefundDialog({
    field,
    open,
    onOpenChange,
    fallbackVenuePolicy,
}: QuickFieldRefundDialogProps) {
    const venuePolicy = field.venue ?? fallbackVenuePolicy ?? null;
    const venueRefundable = venuePolicy?.isRefundable ?? true;
    const venueDeadline =
        venuePolicy?.refundDeadlineHours ?? DEFAULT_REFUND_DEADLINE_HOURS;

    const initialInherit =
        field.isRefundable === null || field.isRefundable === undefined;

    const [inheritVenue, setInheritVenue] = useState(initialInherit);
    const [customRefundable, setCustomRefundable] = useState<boolean>(
        field.isRefundable ?? venueRefundable
    );
    const [deadlineHours, setDeadlineHours] = useState<string>(
        String(field.refundDeadlineHours ?? venueDeadline)
    );
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const { mutate: updateField, isPending } = useUpdateField(field.id);

    const resetFromProps = () => {
        const nextInherit =
            field.isRefundable === null || field.isRefundable === undefined;
        setInheritVenue(nextInherit);
        setCustomRefundable(field.isRefundable ?? venueRefundable);
        setDeadlineHours(String(field.refundDeadlineHours ?? venueDeadline));
        setErrorMsg(null);
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (nextOpen) {
            resetFromProps();
        }
        onOpenChange(nextOpen);
    };

    const handleSave = () => {
        setErrorMsg(null);

        if (inheritVenue) {
            updateField(
                {
                    isRefundable: null,
                    refundDeadlineHours: null,
                },
                {
                    onSuccess: () => onOpenChange(false),
                }
            );
            return;
        }

        if (!customRefundable) {
            updateField(
                {
                    isRefundable: false,
                    refundDeadlineHours: null,
                },
                {
                    onSuccess: () => onOpenChange(false),
                }
            );
            return;
        }

        const parsed = Number(deadlineHours);
        if (
            !Number.isInteger(parsed) ||
            parsed < MIN_REFUND_DEADLINE_HOURS ||
            parsed > MAX_REFUND_DEADLINE_HOURS
        ) {
            setErrorMsg(
                `Batas waktu refund harus bilangan bulat ${MIN_REFUND_DEADLINE_HOURS}–${MAX_REFUND_DEADLINE_HOURS} jam.`
            );
            return;
        }

        updateField(
            {
                isRefundable: true,
                refundDeadlineHours: parsed,
            },
            {
                onSuccess: () => onOpenChange(false),
            }
        );
    };

    const parsedPreview = Number(deadlineHours);

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <RotateCcw className="h-4 w-4 text-primary" />
                        Atur Kebijakan Refund
                    </DialogTitle>
                    <DialogDescription>
                        Lapangan{" "}
                        <span className="font-medium text-foreground">
                            {field.name}
                        </span>
                        {venuePolicy?.name ? ` · ${venuePolicy.name}` : ""}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-1">
                    <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/20 p-3.5">
                        <div className="space-y-0.5">
                            <Label
                                htmlFor={`inherit-refund-${field.id}`}
                                className="text-sm font-medium cursor-pointer"
                            >
                                Ikuti Kebijakan Venue
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Otomatis mengikuti pengaturan default Tempat
                                Olahraga.
                            </p>
                        </div>
                        <Switch
                            id={`inherit-refund-${field.id}`}
                            checked={inheritVenue}
                            onCheckedChange={(checked) => {
                                setInheritVenue(checked);
                                setErrorMsg(null);
                                if (!checked) {
                                    setCustomRefundable(
                                        field.isRefundable ?? venueRefundable
                                    );
                                    setDeadlineHours(
                                        String(
                                            field.refundDeadlineHours ??
                                                venueDeadline
                                        )
                                    );
                                }
                            }}
                        />
                    </div>

                    {inheritVenue ? (
                        <div className="rounded-lg border bg-background p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground">
                                Kebijakan Venue saat ini:
                            </span>
                            <RefundPolicyBadge
                                isRefundable={venueRefundable}
                                deadlineHours={venueDeadline}
                            />
                        </div>
                    ) : (
                        <div className="space-y-3 rounded-lg border p-3.5">
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                    <Label
                                        htmlFor={`custom-refund-${field.id}`}
                                        className="text-xs font-medium cursor-pointer"
                                    >
                                        Izinkan Pembatalan &amp; Refund (Kustom)
                                    </Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Override khusus untuk lapangan ini.
                                    </p>
                                </div>
                                <Switch
                                    id={`custom-refund-${field.id}`}
                                    checked={customRefundable}
                                    onCheckedChange={(checked) => {
                                        setCustomRefundable(checked);
                                        setErrorMsg(null);
                                        if (checked && !deadlineHours) {
                                            setDeadlineHours(
                                                String(venueDeadline)
                                            );
                                        }
                                    }}
                                />
                            </div>

                            {customRefundable ? (
                                <div className="space-y-2 pt-2 border-t">
                                    <Label
                                        htmlFor={`deadline-${field.id}`}
                                        className="text-xs font-medium"
                                    >
                                        Batas Waktu Refund (jam sebelum main)
                                    </Label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {REFUND_DEADLINE_PRESETS.map(
                                            (preset) => (
                                                <Button
                                                    key={preset}
                                                    type="button"
                                                    size="sm"
                                                    variant={
                                                        parsedPreview === preset
                                                            ? "default"
                                                            : "outline"
                                                    }
                                                    className="h-7 px-2.5 text-xs"
                                                    onClick={() => {
                                                        setDeadlineHours(
                                                            String(preset)
                                                        );
                                                        setErrorMsg(null);
                                                    }}
                                                >
                                                    {preset} jam
                                                </Button>
                                            )
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        <Input
                                            id={`deadline-${field.id}`}
                                            type="number"
                                            min={MIN_REFUND_DEADLINE_HOURS}
                                            max={MAX_REFUND_DEADLINE_HOURS}
                                            value={deadlineHours}
                                            onChange={(e) => {
                                                setDeadlineHours(
                                                    e.target.value
                                                );
                                                setErrorMsg(null);
                                            }}
                                            className="w-28 h-9"
                                        />
                                        <span className="text-xs text-muted-foreground">
                                            jam (1–720)
                                            {Number.isInteger(parsedPreview) &&
                                                parsedPreview >= 1 && (
                                                    <>
                                                        {" "}
                                                        ·{" "}
                                                        <span className="font-medium text-foreground">
                                                            {formatRefundDeadlineHours(
                                                                parsedPreview
                                                            )}
                                                        </span>
                                                    </>
                                                )}
                                        </span>
                                    </div>
                                    {errorMsg && (
                                        <p className="text-xs text-destructive">
                                            {errorMsg}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                                    <Info className="h-4 w-4 shrink-0 mt-0.5" />
                                    <span>
                                        Pelanggan tidak dapat membatalkan
                                        pesanan lunas. Pembatalan sepihak oleh
                                        Mitra tetap wajib refund 100%.
                                    </span>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={isPending}
                    >
                        Batal
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        disabled={isPending}
                    >
                        {isPending && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        Simpan Kebijakan
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

interface TableFieldRefundCellProps {
    field: QuickRefundFieldTarget;
    fallbackVenuePolicy?: {
        name?: string;
        isRefundable?: boolean;
        refundDeadlineHours?: number;
    } | null;
}

/**
 * Clickable refund policy badge cell in Renter field tables that opens
 * QuickFieldRefundDialog directly.
 */
export function TableFieldRefundCell({
    field,
    fallbackVenuePolicy,
}: TableFieldRefundCellProps) {
    const [open, setOpen] = useState(false);
    const policy = resolveFieldRefundPolicy({
        ...field,
        venue: field.venue ?? fallbackVenuePolicy ?? undefined,
    });

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                title="Klik untuk ubah kebijakan refund"
                className="group/refund inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <RefundPolicyBadge
                    isRefundable={policy.isRefundable}
                    deadlineHours={policy.refundDeadlineHours}
                    source={policy.source}
                    showSource
                    compact
                />
                <Pencil className="h-3 w-3 text-muted-foreground opacity-50 transition-opacity group-hover/refund:opacity-100 shrink-0" />
            </button>

            <QuickFieldRefundDialog
                field={field}
                open={open}
                onOpenChange={setOpen}
                fallbackVenuePolicy={fallbackVenuePolicy}
            />
        </>
    );
}
