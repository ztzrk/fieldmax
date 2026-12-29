"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    REFUND_STATUS_META,
    StatusBadge,
} from "@/components/shared/StatusBadge";
import { formatDate, formatPrice } from "@/lib/utils";
import { Banknote } from "lucide-react";

interface BookingRefundInfo {
    status: string;
    amount: number;
    bankName?: string | null;
    accountNumber?: string | null;
    accountHolderName?: string | null;
    refundReference?: string | null;
    adminNote?: string | null;
}

interface BookingRefundCardProps {
    cancelledByRole?: string | null;
    cancelledAt?: string | Date | null;
    cancellationReason?: string | null;
    refund?: BookingRefundInfo | null;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
    onBankNameChange: (value: string) => void;
    onAccountNumberChange: (value: string) => void;
    onAccountHolderNameChange: (value: string) => void;
    onSubmitRefundAccount: (e: React.FormEvent) => void;
    isSubmittingRefundAccount: boolean;
}

export function BookingRefundCard({
    cancelledByRole,
    cancelledAt,
    cancellationReason,
    refund,
    bankName,
    accountNumber,
    accountHolderName,
    onBankNameChange,
    onAccountNumberChange,
    onAccountHolderNameChange,
    onSubmitRefundAccount,
    isSubmittingRefundAccount,
}: BookingRefundCardProps) {
    return (
        <Card className="border-destructive/30 shadow-sm rounded-2xl py-0 overflow-hidden">
            <CardHeader className="bg-destructive/5 border-b border-border/50 py-4 px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                        <Banknote className="h-5 w-5 text-primary" />
                        Informasi Pembatalan &amp; Refund
                    </CardTitle>
                    {refund && (
                        <StatusBadge
                            label={
                                REFUND_STATUS_META[refund.status]?.label ||
                                refund.status
                            }
                            tone={
                                REFUND_STATUS_META[refund.status]?.tone ||
                                "neutral"
                            }
                            dot
                        />
                    )}
                </div>
            </CardHeader>
            <CardContent className="p-6 space-y-4 text-sm">
                <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                        <p className="text-xs text-muted-foreground">
                            Dibatalkan Oleh
                        </p>
                        <p className="font-semibold">
                            {cancelledByRole === "RENTER"
                                ? "Mitra Pengelola Lapangan"
                                : cancelledByRole === "USER"
                                  ? "Anda (Pelanggan)"
                                  : "Sistem / Admin"}
                        </p>
                    </div>
                    {cancelledAt && (
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Waktu Pembatalan
                            </p>
                            <p className="font-semibold">
                                {formatDate(cancelledAt)}
                            </p>
                        </div>
                    )}
                </div>

                {cancellationReason && (
                    <div className="rounded-xl bg-muted/40 border border-border/60 p-3.5 text-xs">
                        <strong className="block mb-1 text-foreground">
                            Alasan Pembatalan:
                        </strong>
                        <p className="text-muted-foreground">
                            {cancellationReason}
                        </p>
                    </div>
                )}

                {refund && (
                    <div className="rounded-xl border border-border/60 p-4 space-y-3 bg-muted/20">
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">
                                Total Pengembalian Dana (100%)
                            </span>
                            <span className="text-base font-bold text-primary tabular-nums">
                                {formatPrice(refund.amount)}
                            </span>
                        </div>

                        {refund.bankName &&
                        refund.accountNumber &&
                        refund.accountHolderName ? (
                            <div className="text-xs space-y-1 pt-2 border-t border-border/50">
                                <p className="font-semibold text-foreground">
                                    Rekening / E-Wallet Tujuan:
                                </p>
                                <p className="text-muted-foreground">
                                    {refund.bankName} &middot;{" "}
                                    <span className="font-mono text-foreground">
                                        {refund.accountNumber}
                                    </span>{" "}
                                    (a.n. {refund.accountHolderName})
                                </p>
                                {refund.status === "PROCESSED" && (
                                    <div className="pt-2 text-status-success space-y-0.5">
                                        <p>
                                            <strong>
                                                Dana sudah ditransfer
                                            </strong>{" "}
                                            (Ref: {refund.refundReference})
                                        </p>
                                        {refund.adminNote && (
                                            <p className="text-muted-foreground">
                                                Catatan: {refund.adminNote}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <form
                                onSubmit={onSubmitRefundAccount}
                                className="space-y-3 pt-2 border-t border-border/50"
                            >
                                <p className="text-xs font-medium text-status-warning">
                                    Lengkapi rekening bank atau e-wallet tujuan
                                    agar tim Admin kami dapat mentransfer dana
                                    refund Anda.
                                </p>
                                <div className="grid sm:grid-cols-3 gap-2.5">
                                    <div className="space-y-1">
                                        <Label
                                            htmlFor="refund-bank-name"
                                            className="text-xs"
                                        >
                                            Bank / E-Wallet *
                                        </Label>
                                        <Input
                                            id="refund-bank-name"
                                            value={bankName}
                                            onChange={(e) =>
                                                onBankNameChange(e.target.value)
                                            }
                                            placeholder="BCA / GoPay"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label
                                            htmlFor="refund-account-number"
                                            className="text-xs"
                                        >
                                            No. Rekening / HP *
                                        </Label>
                                        <Input
                                            id="refund-account-number"
                                            value={accountNumber}
                                            onChange={(e) =>
                                                onAccountNumberChange(
                                                    e.target.value
                                                )
                                            }
                                            placeholder="1234567890"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label
                                            htmlFor="refund-account-holder"
                                            className="text-xs"
                                        >
                                            Atas Nama *
                                        </Label>
                                        <Input
                                            id="refund-account-holder"
                                            value={accountHolderName}
                                            onChange={(e) =>
                                                onAccountHolderNameChange(
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Nama Pemilik"
                                            required
                                        />
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={isSubmittingRefundAccount}
                                    className="rounded-xl"
                                >
                                    {isSubmittingRefundAccount
                                        ? "Menyimpan..."
                                        : "Simpan Rekening Tujuan Refund"}
                                </Button>
                            </form>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
