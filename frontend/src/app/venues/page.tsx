"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { useInfinitePublicVenues } from "@/hooks/useVenues";
import { useGetAllSportTypesWithoutPagination } from "@/hooks/useSportTypes";
import { useDebounce } from "@/hooks/useDebounce";
import { ArrowUpDown, RotateCcw, Search as SearchIcon } from "lucide-react";
import { VenueCard } from "@/components/venues/VenueCard";
import { FieldCardSkeleton } from "@/components/fields/FieldCardSkeleton";
import { ProgressiveLoadMore } from "@/components/shared/ProgressiveLoadMore";
import { deduplicateById } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    ActiveChip,
    ActiveFilterChips,
    CatalogFilterSidebar,
    MobileFilterDrawer,
    SportTypeFilter,
} from "@/components/shared/CatalogFilters";

type VenueSortOption = "newest" | "name_asc" | "name_desc" | "fields_desc";

const VENUE_SORT_MAPPING: Record<
    VenueSortOption,
    { sortBy: string; sortOrder: "asc" | "desc" }
> = {
    newest: { sortBy: "createdAt", sortOrder: "desc" },
    name_asc: { sortBy: "name", sortOrder: "asc" },
    name_desc: { sortBy: "name", sortOrder: "desc" },
    fields_desc: { sortBy: "fields", sortOrder: "desc" },
};

const BATCH_SIZE = 12;

/**
 * VenuesPage Component
 *
 * Public listing of all venues with hybrid progressive loading,
 * search by name/address, sport type filtering, and sorting.
 */
export default function VenuesPage() {
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);
    const [selectedSportType, setSelectedSportType] = useState<
        string | undefined
    >(undefined);
    const [sortOption, setSortOption] = useState<VenueSortOption>("newest");

    const { data: sportTypes = [] } = useGetAllSportTypesWithoutPagination();
    const { sortBy, sortOrder } = VENUE_SORT_MAPPING[sortOption];

    const {
        data: venuesData,
        isLoading: isVenuesLoading,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
    } = useInfinitePublicVenues(
        BATCH_SIZE,
        debouncedSearch.length > 0 ? debouncedSearch : undefined,
        sortBy,
        sortOrder,
        selectedSportType
    );

    const venues = useMemo(
        () =>
            deduplicateById(
                venuesData?.pages.flatMap((page) => page.data) ?? []
            ),
        [venuesData]
    );
    const totalVenues = venuesData?.pages[0]?.meta?.total ?? 0;
    const loadedPages = venuesData?.pages.length ?? 0;

    const handleResetFilters = () => {
        setSearch("");
        setSelectedSportType(undefined);
        setSortOption("newest");
    };

    const selectedSportName = useMemo(
        () => sportTypes.find((s) => s.id === selectedSportType)?.name,
        [sportTypes, selectedSportType]
    );

    const activeChips = useMemo<ActiveChip[]>(() => {
        const chips: ActiveChip[] = [];
        if (search.trim()) {
            chips.push({
                key: "search",
                label: `Cari: "${search.trim()}"`,
                onRemove: () => setSearch(""),
            });
        }
        if (selectedSportType) {
            chips.push({
                key: "sport",
                label: `Olahraga: ${selectedSportName ?? "Terpilih"}`,
                onRemove: () => setSelectedSportType(undefined),
            });
        }
        return chips;
    }, [search, selectedSportType, selectedSportName]);

    const activeSidebarFilterCount = selectedSportType ? 1 : 0;
    const hasAnyFilterOrSort =
        activeChips.length > 0 || sortOption !== "newest";

    const filterSections = (
        <SportTypeFilter
            title="Tersedia Olahraga"
            sportTypes={sportTypes}
            selectedSportType={selectedSportType}
            onSelectSportType={(id) => setSelectedSportType(id)}
        />
    );

    return (
        <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 py-8 bg-background">
            {/* Page Header */}
            <div className="mb-6">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {search
                        ? `Tempat Olahraga untuk "${search}"`
                        : "Semua Tempat Olahraga"}
                </h1>
                <p className="text-muted-foreground text-sm mt-1 tabular-nums">
                    {totalVenues.toLocaleString("id-ID")} tempat olahraga
                    ditemukan
                </p>
            </div>

            {/* Marketplace 2-Column Layout */}
            <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* Left Sticky Filter Sidebar (Desktop) */}
                <CatalogFilterSidebar
                    activeFilterCount={activeSidebarFilterCount}
                    onReset={handleResetFilters}
                >
                    {filterSections}
                </CatalogFilterSidebar>

                {/* Right Content */}
                <div className="flex-1 w-full min-w-0 space-y-5">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                type="search"
                                aria-label="Cari nama atau alamat tempat olahraga"
                                placeholder="Cari nama atau alamat tempat olahraga..."
                                className="pl-9 w-full"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <MobileFilterDrawer
                                activeFilterCount={activeSidebarFilterCount}
                                onReset={handleResetFilters}
                            >
                                {filterSections}
                            </MobileFilterDrawer>

                            <Select
                                value={sortOption}
                                onValueChange={(val: VenueSortOption) =>
                                    setSortOption(val)
                                }
                            >
                                <SelectTrigger className="w-full sm:w-[215px] bg-card">
                                    <ArrowUpDown className="mr-2 h-4 w-4 text-muted-foreground shrink-0" />
                                    <SelectValue placeholder="Urutkan" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="newest">
                                        Terbaru
                                    </SelectItem>
                                    <SelectItem value="name_asc">
                                        Nama Tempat (A–Z)
                                    </SelectItem>
                                    <SelectItem value="name_desc">
                                        Nama Tempat (Z–A)
                                    </SelectItem>
                                    <SelectItem value="fields_desc">
                                        Lapangan Terbanyak
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <ActiveFilterChips
                        chips={activeChips}
                        onResetAll={handleResetFilters}
                    />

                    {isVenuesLoading ? (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                            {Array.from({ length: BATCH_SIZE }).map((_, i) => (
                                <FieldCardSkeleton key={i} />
                            ))}
                        </div>
                    ) : venues.length === 0 ? (
                        <div className="text-center py-20 px-4 text-muted-foreground bg-card border border-dashed border-border rounded-2xl">
                            <p className="text-lg font-semibold text-foreground">
                                Tempat olahraga tidak ditemukan
                            </p>
                            <p className="text-sm mt-1">
                                Coba ubah kata kunci pencarian atau filter
                                olahraga Anda.
                            </p>
                            {hasAnyFilterOrSort && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-4 gap-1.5"
                                    onClick={handleResetFilters}
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Reset Semua Filter
                                </Button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                                {venues.map((venue, index) => (
                                    <VenueCard
                                        key={venue.id}
                                        venue={venue}
                                        priority={index < 8}
                                    />
                                ))}
                                {isFetchingNextPage &&
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <FieldCardSkeleton
                                            key={`next-venue-skeleton-${i}`}
                                        />
                                    ))}
                            </div>

                            <ProgressiveLoadMore
                                loadedCount={venues.length}
                                totalCount={totalVenues}
                                loadedPages={loadedPages}
                                hasNextPage={Boolean(hasNextPage)}
                                isFetchingNextPage={isFetchingNextPage}
                                onLoadMore={() => fetchNextPage()}
                                itemLabel="tempat olahraga"
                                batchSize={BATCH_SIZE}
                                maxAutoLoads={2}
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
