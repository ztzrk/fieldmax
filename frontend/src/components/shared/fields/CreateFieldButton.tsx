"use client";

import { useState } from "react";
import { useCreateField } from "@/hooks/useFields";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { FieldForm } from "./FieldForm";
import { FieldFormSchema } from "@/lib/schema/field.schema";

interface CreateFieldButtonProps {
    venueId: string;
    venuePolicy?: {
        isRefundable?: boolean;
        refundDeadlineHours?: number;
    } | null;
}

/**
 * CreateFieldButton Component
 *
 * Button that triggers a modal dialog for creating a new field.
 * Reuse FieldForm for the creation logic.
 */
export function CreateFieldButton({
    venueId,
    venuePolicy,
}: CreateFieldButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const { mutate: createField, isPending } = useCreateField();

    const handleSubmit = (values: FieldFormSchema) => {
        createField(
            { ...values, venueId: venueId },
            {
                onSuccess: () => {
                    setIsOpen(false);
                },
            }
        );
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button>Tambah Lapangan</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Tambah Lapangan Baru</DialogTitle>
                </DialogHeader>
                <FieldForm
                    initialData={{ venueId }}
                    venuePolicy={venuePolicy}
                    onSubmit={handleSubmit}
                    isPending={isPending}
                />
            </DialogContent>
        </Dialog>
    );
}
