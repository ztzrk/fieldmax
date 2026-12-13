"use client";

import {
    Column,
    ColumnDef,
    flexRender,
    getCoreRowModel,
    useReactTable,
    getSortedRowModel,
    SortingState,
    RowSelectionState,
    VisibilityState,
    getPaginationRowModel,
    PaginationState,
    OnChangeFn,
} from "@tanstack/react-table";
import { DataTableViewOptions } from "@/components/shared/DataTableViewOptions";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import ConfirmationDialog from "@/components/shared/ConfirmationDialog";
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Inbox,
    Loader2,
    RotateCcw,
    Search,
    Trash2,
    X,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SortableHeaderProps<TData, TValue> {
    column: Column<TData, TValue>;
    title: string;
    align?: "left" | "center" | "right";
}

/**
 * Shared sortable column header button with active directional indicator.
 */
export function SortableHeader<TData, TValue>({
    column,
    title,
    align = "left",
}: SortableHeaderProps<TData, TValue>) {
    const sorted = column.getIsSorted();

    return (
        <div
            className={cn(
                "flex",
                align === "right" && "justify-end",
                align === "center" && "justify-center"
            )}
        >
            <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => column.toggleSorting(sorted === "asc")}
                className={cn(
                    "group h-8 px-2 text-xs font-medium tracking-wide rounded-md hover:bg-muted/70",
                    align === "left" && "-ml-2",
                    align === "right" && "-mr-2",
                    sorted
                        ? "text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                )}
            >
                <span>{title}</span>
                {sorted === "asc" ? (
                    <ArrowUp className="ml-1.5 h-3.5 w-3.5 text-primary" />
                ) : sorted === "desc" ? (
                    <ArrowDown className="ml-1.5 h-3.5 w-3.5 text-primary" />
                ) : (
                    <ArrowUpDown className="ml-1.5 h-3.5 w-3.5 opacity-30 transition-opacity group-hover:opacity-80" />
                )}
            </Button>
        </div>
    );
}

export interface ActiveFilterChip {
    key: string;
    label: string;
    valueLabel: string;
    onRemove: () => void;
}

interface DataTableProps<TData, TValue> {
    columns: ColumnDef<TData, TValue>[];
    data: TData[];
    onDeleteSelected?: (selectedIds: string[]) => Promise<void>;
    pageCount: number;
    pagination: PaginationState;
    onPaginationChange: (pagination: PaginationState) => void;
    onSearch?: (value: string) => void;
    searchValue?: string;
    searchPlaceholder?: string;
    filters?: React.ReactNode;
    activeFilterChips?: ActiveFilterChip[];
    hasActiveFilters?: boolean;
    onResetFilters?: () => void;
    isFetching?: boolean;
    showViewOptions?: boolean;
    columnLabels?: Record<string, string>;
}

/**
 * DataTable Component
 *
 * Reusable table component built on Tanstack Table.
 * Supports sorting, pagination, row selection, filters, column visibility, and bulk deletion.
 */
export function DataTable<TData, TValue>({
    columns,
    data,
    onDeleteSelected,
    pageCount,
    pagination,
    onPaginationChange,
    onSearch,
    searchValue,
    searchPlaceholder = "Cari data...",
    filters,
    activeFilterChips = [],
    hasActiveFilters = false,
    onResetFilters,
    isFetching = false,
    showViewOptions = true,
    columnLabels,
    sorting,
    onSortingChange,
}: DataTableProps<TData, TValue> & {
    sorting?: SortingState;
    onSortingChange?: OnChangeFn<SortingState>;
}) {
    const [internalSorting, setInternalSorting] = useState<SortingState>([]);
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    const [columnVisibility, setColumnVisibility] =
        useState<VisibilityState>({});

    const table = useReactTable({
        data,
        columns,
        getCoreRowModel: getCoreRowModel(),
        onSortingChange: onSortingChange || setInternalSorting,
        getSortedRowModel: getSortedRowModel(),
        onRowSelectionChange: setRowSelection,
        onColumnVisibilityChange: setColumnVisibility,
        getPaginationRowModel: getPaginationRowModel(),
        pageCount,
        onPaginationChange: (updater) => {
            const newPagination =
                typeof updater === "function" ? updater(pagination) : updater;
            onPaginationChange(newPagination);
        },
        manualPagination: true,
        manualSorting: !!onSortingChange, // Enable manual sorting if onSortingChange is provided
        state: {
            sorting: onSortingChange ? sorting : internalSorting,
            rowSelection,
            columnVisibility,
            pagination,
        },
    });

    const handleDelete = async () => {
        const selectedIds = table
            .getFilteredSelectedRowModel()
            .rows.map((row) => (row.original as { id: string }).id);

        if (onDeleteSelected) {
            await onDeleteSelected(selectedIds);
            table.resetRowSelection();
        }
    };

    const effectiveHasActiveFilters =
        hasActiveFilters || activeFilterChips.length > 0;
    const showResetButton =
        Boolean(onResetFilters) &&
        (effectiveHasActiveFilters || Boolean(searchValue));

    const selectedCount = table.getFilteredSelectedRowModel().rows.length;

    return (
        <div className="w-full min-w-0 space-y-3.5">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                    {onSearch && (
                        <div className="relative w-full sm:w-64 lg:w-72">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/80" />
                            <Input
                                placeholder={searchPlaceholder}
                                aria-label={searchPlaceholder}
                                className="h-9 rounded-lg border-border/80 bg-background pl-9 pr-8 text-sm shadow-none transition-colors focus-visible:border-primary/60"
                                value={searchValue ?? ""}
                                onChange={(event) => onSearch(event.target.value)}
                            />
                            {searchValue && (
                                <button
                                    type="button"
                                    onClick={() => onSearch("")}
                                    aria-label="Bersihkan pencarian"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    )}
                    {filters && (
                        <div className="flex flex-wrap items-center gap-2">
                            {filters}
                        </div>
                    )}
                    {showResetButton && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onResetFilters}
                            className="h-9 gap-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset
                        </Button>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2">
                    {isFetching && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                            <Loader2 className="h-3 w-3 animate-spin text-primary" />
                            Memperbarui
                        </span>
                    )}
                    {showViewOptions && (
                        <DataTableViewOptions
                            table={table}
                            columnLabels={columnLabels}
                        />
                    )}
                </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                    {activeFilterChips.map((chip) => (
                        <Badge
                            key={chip.key}
                            variant="secondary"
                            className="h-7 gap-1.5 rounded-md border border-border/60 bg-muted/50 pl-2.5 pr-1.5 text-xs font-normal"
                        >
                            <span className="text-muted-foreground">
                                {chip.label}:
                            </span>
                            <span className="font-medium text-foreground">
                                {chip.valueLabel}
                            </span>
                            <button
                                type="button"
                                onClick={chip.onRemove}
                                aria-label={`Hapus filter ${chip.label} ${chip.valueLabel}`}
                                className="ml-0.5 rounded-sm p-0.5 text-muted-foreground hover:bg-muted-foreground/20 hover:text-foreground"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        </Badge>
                    ))}
                </div>
            )}

            {/* Contextual Bulk Selection Bar */}
            {onDeleteSelected && selectedCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/[0.04] px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                            {selectedCount}
                        </span>
                        <span className="font-medium text-foreground">
                            baris dipilih
                        </span>
                        <button
                            type="button"
                            onClick={() => table.resetRowSelection()}
                            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                        >
                            Batalkan pilihan
                        </button>
                    </div>
                    <ConfirmationDialog
                        trigger={
                            <Button
                                variant="destructive"
                                size="sm"
                                className="h-8 gap-1.5 rounded-lg text-xs"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus {selectedCount} dipilih
                            </Button>
                        }
                        title={`Yakin ingin menghapus ${selectedCount} item?`}
                        description="Tindakan ini tidak dapat dibatalkan."
                        onConfirm={handleDelete}
                    />
                </div>
            )}

            {/* Table Container */}
            <div
                className={cn(
                    "relative rounded-xl border border-border/70 bg-card overflow-hidden w-full max-w-[calc(100vw-4rem)] md:max-w-full transition-opacity duration-150",
                    isFetching && "opacity-75"
                )}
            >
                {isFetching && (
                    <div className="absolute inset-x-0 top-0 z-10 h-0.5 bg-primary/20 overflow-hidden">
                        <div className="h-full w-1/3 bg-primary animate-pulse motion-reduce:animate-none" />
                    </div>
                )}
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id}>
                                {headerGroup.headers.map((header) => (
                                    <TableHead
                                        key={header.id}
                                        style={{
                                            width:
                                                header.getSize() !== 150
                                                    ? header.getSize()
                                                    : undefined,
                                        }}
                                    >
                                        {header.isPlaceholder
                                            ? null
                                            : flexRender(
                                                  header.column.columnDef
                                                      .header,
                                                  header.getContext()
                                              )}
                                    </TableHead>
                                ))}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {table.getRowModel().rows?.length ? (
                            table.getRowModel().rows.map((row) => (
                                <TableRow
                                    key={row.id}
                                    data-state={
                                        row.getIsSelected() && "selected"
                                    }
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell
                                            key={cell.id}
                                            style={{
                                                width:
                                                    cell.column.getSize() !==
                                                    150
                                                        ? cell.column.getSize()
                                                        : undefined,
                                            }}
                                        >
                                            {flexRender(
                                                cell.column.columnDef.cell,
                                                cell.getContext()
                                            )}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        ) : (
                            <TableRow className="hover:bg-transparent">
                                <TableCell
                                    colSpan={columns.length}
                                    className="h-44 text-center"
                                >
                                    <div className="flex flex-col items-center justify-center gap-2.5 py-4">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                                            <Inbox className="h-5 w-5" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-medium text-foreground">
                                                {hasActiveFilters || searchValue
                                                    ? "Data tidak ditemukan"
                                                    : "Belum ada data"}
                                            </p>
                                            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                                                {hasActiveFilters || searchValue
                                                    ? "Coba ubah kata kunci pencarian atau hapus filter yang aktif."
                                                    : "Data akan muncul di sini setelah tersedia."}
                                            </p>
                                        </div>
                                        {showResetButton && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={onResetFilters}
                                                className="mt-1 h-8 gap-1.5 rounded-lg text-xs"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" />
                                                Reset Filter
                                            </Button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-muted-foreground">
                <div className="tabular-nums text-center sm:text-left">
                    {selectedCount > 0 ? (
                        <span>
                            <strong className="font-medium text-foreground">
                                {selectedCount}
                            </strong>{" "}
                            dari {table.getFilteredRowModel().rows.length} baris
                            dipilih
                        </span>
                    ) : (
                        <span>
                            Menampilkan{" "}
                            <strong className="font-medium text-foreground">
                                {table.getRowModel().rows.length}
                            </strong>{" "}
                            baris pada halaman ini
                        </span>
                    )}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
                    <div className="flex items-center gap-2">
                        <span>Tampilkan</span>
                        <Select
                            value={`${table.getState().pagination.pageSize}`}
                            onValueChange={(value) => {
                                table.setPageSize(Number(value));
                            }}
                        >
                            <SelectTrigger className="h-8 w-auto min-w-[64px] rounded-lg border-border/80 bg-background text-xs text-foreground shadow-none">
                                <SelectValue
                                    placeholder={
                                        table.getState().pagination.pageSize
                                    }
                                />
                            </SelectTrigger>
                            <SelectContent side="top">
                                {[10, 20, 30, 40, 50].map((pageSize) => (
                                    <SelectItem
                                        key={pageSize}
                                        value={`${pageSize}`}
                                    >
                                        {pageSize}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center justify-center font-medium text-foreground tabular-nums">
                        Halaman {table.getState().pagination.pageIndex + 1} dari{" "}
                        {Math.max(1, table.getPageCount())}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Button
                            variant="outline"
                            className="hidden h-8 w-8 rounded-lg border-border/80 p-0 shadow-none lg:flex"
                            onClick={() => table.setPageIndex(0)}
                            disabled={!table.getCanPreviousPage()}
                        >
                            <span className="sr-only">Ke halaman pertama</span>
                            <ChevronsLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            className="h-8 w-8 rounded-lg border-border/80 p-0 shadow-none"
                            onClick={() => table.previousPage()}
                            disabled={!table.getCanPreviousPage()}
                        >
                            <span className="sr-only">Ke halaman sebelumnya</span>
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            className="h-8 w-8 rounded-lg border-border/80 p-0 shadow-none"
                            onClick={() => table.nextPage()}
                            disabled={!table.getCanNextPage()}
                        >
                            <span className="sr-only">Ke halaman berikutnya</span>
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            className="hidden h-8 w-8 rounded-lg border-border/80 p-0 shadow-none lg:flex"
                            onClick={() =>
                                table.setPageIndex(table.getPageCount() - 1)
                            }
                            disabled={!table.getCanNextPage()}
                        >
                            <span className="sr-only">Ke halaman terakhir</span>
                            <ChevronsRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
