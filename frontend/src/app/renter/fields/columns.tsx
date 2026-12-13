"use client";

import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Trophy } from "lucide-react";
import { useState } from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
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
import { FieldResponseSchema } from "@/lib/schema/field.schema";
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

const FieldThumbnail = ({
    url,
    name,
}: {
    url?: string;
    name: string;
}) => {
    const [hasError, setHasError] = useState(false);

    return (
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted/60 flex items-center justify-center">
            {url && !hasError ? (
                <Image
                    src={url}
                    alt={name}
                    fill
                    sizes="36px"
                    className="object-cover"
                    onError={() => setHasError(true)}
                />
            ) : (
                <Trophy className="h-4 w-4 text-muted-foreground/60" />
            )}
        </div>
    );
};

/**
 * Component for rendering action buttons (Edit, Refund Quick-Edit, Delete) for a field row.
 */
const ActionsCell = ({ field }: { field: FieldResponseSchema }) => {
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
                        <Link href={`/renter/fields/${field.id}`}>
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
            />
        </>
    );
};

/**
 * Column definitions for the Renter's "My Fields" table.
 * Includes checkboxes, index, status, price formatting, and actions.
 */
export const renterAllFieldColumns: ColumnDef<FieldResponseSchema>[] = [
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
        cell: ({ row }) => {
            const photoUrl = row.original.photos?.[0]?.url;
            return (
                <Link
                    href={`/renter/fields/${row.original.id}`}
                    className="group/name flex items-center gap-3 min-w-0"
                >
                    <FieldThumbnail url={photoUrl} name={row.original.name} />
                    <span className="font-medium text-foreground truncate max-w-[220px] group-hover/name:text-primary transition-colors">
                        {row.original.name}
                    </span>
                </Link>
            );
        },
    },
    {
        accessorKey: "sportType.name",
        header: ({ column }) => (
            <SortableHeader column={column} title="Cabang Olahraga" />
        ),
        cell: ({ row }) => (
            <Badge
                variant="secondary"
                className="font-normal text-xs rounded-md bg-muted/70 text-foreground/85"
            >
                {row.original.sportType?.name || "-"}
            </Badge>
        ),
    },
    {
        accessorKey: "venue.name",
        header: ({ column }) => (
            <SortableHeader column={column} title="Tempat Olahraga" />
        ),
        cell: ({ row }) => (
            <span className="text-muted-foreground truncate block max-w-[200px]">
                {row.original.venue?.name || "-"}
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
                <TableFieldRefundCell field={row.original} />
            </div>
        ),
        enableSorting: false,
    },
    {
        accessorKey: "isClosed",
        header: ({ column }) => (
            <SortableHeader
                column={column}
                title="Ketersediaan"
                align="center"
            />
        ),
        cell: ({ row }) => (
            <div className="flex justify-center">
                <TableFieldClosureSwitch
                    fieldId={row.original.id}
                    fieldName={row.original.name}
                    isClosed={row.original.isClosed}
                />
            </div>
        ),
    },
    {
        accessorKey: "status",
        header: ({ column }) => (
            <SortableHeader column={column} title="Status" align="center" />
        ),
        size: 80,
        cell: ({ row }) => {
            const status = row.original.status;
            const meta = APPROVAL_STATUS_META[status] ?? {
                label: status,
                tone: "neutral" as const,
            };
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
                <ActionsCell field={row.original} />
            </div>
        ),
    },
];
