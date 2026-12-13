"use client";

import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SortableHeader } from "@/components/shared/DataTable";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDeleteField } from "@/hooks/useFields";
import ConfirmationDialog from "@/components/shared/ConfirmationDialog";
import { FieldNestedResponseSchema } from "@/lib/schema/venue.schema";
import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { formatPrice } from "@/lib/utils";
import {
    APPROVAL_STATUS_META,
    StatusBadge,
} from "@/components/shared/StatusBadge";
import {
    QuickFieldRefundDialog,
    TableFieldClosureSwitch,
    TableFieldRefundCell,
} from "@/components/shared/fields/TableFieldQuickControls";

interface VenuePolicyInfo {
    name?: string;
    isRefundable?: boolean;
    refundDeadlineHours?: number;
}

/**
 * Component for rendering action buttons (Edit, Refund Quick-Edit, Delete) for a field row within a venue.
 */
const ActionsCell = ({
    field,
    venueId,
    venuePolicy,
}: {
    field: FieldNestedResponseSchema;
    venueId: string;
    venuePolicy?: VenuePolicyInfo | null;
}) => {
    const { mutate: deleteField } = useDeleteField();
    const [refundOpen, setRefundOpen] = useState(false);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Buka menu aksi</span>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                        <Link
                            href={`/renter/fields/${field.id}?fromVenue=${venueId}`}
                        >
                            Edit Detail
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setRefundOpen(true)}>
                        Atur Kebijakan Refund
                    </DropdownMenuItem>
                    <ConfirmationDialog
                        trigger={
                            <DropdownMenuItem
                                className="text-destructive"
                                onSelect={(e) => e.preventDefault()}
                            >
                                Hapus
                            </DropdownMenuItem>
                        }
                        title="Apakah Anda yakin?"
                        description={`Tindakan ini akan menghapus lapangan "${field.name}" secara permanen.`}
                        onConfirm={() => deleteField(field.id)}
                    />
                </DropdownMenuContent>
            </DropdownMenu>

            <QuickFieldRefundDialog
                field={field}
                open={refundOpen}
                onOpenChange={setRefundOpen}
                fallbackVenuePolicy={venuePolicy}
            />
        </>
    );
};

/**
 * Column definitions for the "Fields in this Venue" table.
 * Includes checkboxes, name, sport type, price, inline refund policy & closure controls, status, and actions.
 */
export const getRenterFieldColumns = (
    venueId: string,
    venuePolicy?: VenuePolicyInfo | null
): ColumnDef<FieldNestedResponseSchema>[] => [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) =>
                    table.toggleAllPageRowsSelected(!!value)
                }
                aria-label="Pilih semua"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Pilih baris"
            />
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "index",
        header: () => <div className="text-center">#</div>,
        size: 50,
        cell: ({ row, table }) => {
            const index = row.index;
            const { pageIndex, pageSize } = table.getState().pagination;
            return (
                <div className="text-center text-xs text-muted-foreground tabular-nums">
                    {pageIndex * pageSize + index + 1}
                </div>
            );
        },
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "name",
        header: ({ column }) => (
            <SortableHeader column={column} title="Nama Lapangan" />
        ),
        cell: ({ row }) => (
            <Link
                href={`/renter/fields/${row.original.id}?fromVenue=${venueId}`}
                className="font-medium text-foreground hover:text-primary transition-colors"
            >
                {row.original.name}
            </Link>
        ),
    },
    {
        accessorKey: "sportTypeName",
        header: ({ column }) => (
            <SortableHeader column={column} title="Cabang Olahraga" />
        ),
        cell: ({ row }) => (
            <span className="text-muted-foreground">
                {row.original.sportTypeName || "-"}
            </span>
        ),
    },
    {
        accessorKey: "pricePerHour",
        header: ({ column }) => (
            <SortableHeader
                column={column}
                title="Harga / Jam"
                align="right"
            />
        ),
        cell: ({ row }) => {
            const amount = parseFloat(row.getValue("pricePerHour"));
            return (
                <div className="text-right font-semibold text-foreground tabular-nums">
                    {formatPrice(amount)}
                </div>
            );
        },
    },
    {
        id: "refundPolicy",
        header: () => <div className="text-center">Kebijakan Refund</div>,
        cell: ({ row }) => (
            <div className="flex justify-center">
                <TableFieldRefundCell
                    field={row.original}
                    fallbackVenuePolicy={venuePolicy}
                />
            </div>
        ),
        enableSorting: false,
    },
    {
        id: "isClosed",
        header: () => <div className="text-center">Ketersediaan</div>,
        cell: ({ row }) => (
            <div className="flex justify-center">
                <TableFieldClosureSwitch
                    fieldId={row.original.id}
                    fieldName={row.original.name}
                    isClosed={row.original.isClosed ?? false}
                />
            </div>
        ),
        enableSorting: false,
    },
    {
        accessorKey: "status",
        header: ({ column }) => (
            <SortableHeader column={column} title="Status" align="center" />
        ),
        size: 80,
        cell: ({ row }) => {
            const status = row.original.status;
            const meta = status
                ? APPROVAL_STATUS_META[status] ?? {
                      label: status,
                      tone: "neutral" as const,
                  }
                : { label: "-", tone: "neutral" as const };
            return (
                <div className="flex justify-center">
                    <StatusBadge label={meta.label} tone={meta.tone} dot />
                </div>
            );
        },
    },
    {
        id: "actions",
        header: () => <div className="text-center">Aksi</div>,
        cell: ({ row }) => (
            <div className="flex justify-center">
                <ActionsCell
                    field={row.original}
                    venueId={venueId}
                    venuePolicy={venuePolicy}
                />
            </div>
        ),
    },
];
