"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatRefundDeadlineHours } from "@/lib/refundPolicy";
import { formatPrice } from "@/lib/utils";

interface BookingPaidCancelDialogProps {
    open: boolean;
    onClose: () => void;
    totalPrice: number;
    refundDeadlineHours: number;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
    cancelReason: string;
    onBankNameChange: (value: string) => void;
    onAccountNumberChange: (value: string) => void;
    onAccountHolderNameChange: (value: string) => void;
    onCancelReasonChange: (value: string) => void;
    onSubmit: () => void;
    isPending: boolean;
}

export function BookingPaidCancelDialog({
    open,
    onClose,
    totalPrice,
    refundDeadlineHours,
    bankName,
    accountNumber,
    accountHolderName,
    cancelReason,
    onBankNameChange,
    onAccountNumberChange,
    onAccountHolderNameChange,
    onCancelReasonChange,
    onSubmit,
    isPending,
}: BookingPaidCancelDialogProps) {
    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Batalkan &amp; Ajukan Refund</DialogTitle>
                    <DialogDescription>
                        Anda berhak atas pengembalian dana penuh (100% sebesar{" "}
                        <strong>{formatPrice(totalPrice)}</strong>) karena
                        pembatalan dilakukan minimal{" "}
                        {formatRefundDeadlineHours(refundDeadlineHours)} sebelum
                        jadwal bermain.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="paid-cancel-bank">
                            Bank atau E-Wallet Tujuan Refund *
                        </Label>
                        <Input
                            id="paid-cancel-bank"
                            value={bankName}
                            onChange={(e) => onBankNameChange(e.target.value)}
                            placeholder="Contoh: BCA, Mandiri, BRI, GoPay, DANA"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="paid-cancel-account-number">
                            Nomor Rekening / Nomor E-Wallet *
                        </Label>
                        <Input
                            id="paid-cancel-account-number"
                            value={accountNumber}
                            onChange={(e) =>
                                onAccountNumberChange(e.target.value)
                            }
                            placeholder="Contoh: 1234567890"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="paid-cancel-account-holder">
                            Nama Pemilik Rekening *
                        </Label>
                        <Input
                            id="paid-cancel-account-holder"
                            value={accountHolderName}
                            onChange={(e) =>
                                onAccountHolderNameChange(e.target.value)
                            }
                            placeholder="Nama sesuai rekening"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="paid-cancel-reason">
                            Alasan Pembatalan (Opsional)
                        </Label>
                        <Textarea
                            id="paid-cancel-reason"
                            value={cancelReason}
                            onChange={(e) =>
                                onCancelReasonChange(e.target.value)
                            }
                            placeholder="Contoh: Rencana bermain dibatalkan oleh tim."
                            rows={2}
                            maxLength={500}
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={onClose}
                        disabled={isPending}
                    >
                        Tutup
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={onSubmit}
                        disabled={
                            !bankName.trim() ||
                            !accountNumber.trim() ||
                            !accountHolderName.trim() ||
                            isPending
                        }
                    >
                        {isPending
                            ? "Memproses..."
                            : "Batalkan & Ajukan Refund"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
