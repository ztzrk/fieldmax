"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowRight, MapPin, Search, Trophy } from "lucide-react";
import { useInfinitePublicFields } from "@/hooks/useFields";
import { useInfinitePublicVenues } from "@/hooks/useVenues";
import { useDebounce } from "@/hooks/useDebounce";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { FieldResponseSchema } from "@/lib/schema/field.schema";
import { FieldCard } from "@/components/fields/FieldCard";
import { FieldCardSkeleton } from "@/components/fields/FieldCardSkeleton";
import { VenueCard } from "@/components/venues/VenueCard";
import { ProgressiveLoadMore } from "@/components/shared/ProgressiveLoadMore";
import { FloatingScrollToTop } from "@/components/shared/FloatingScrollToTop";
import { deduplicateById } from "@/lib/utils";
import { SearchHeader } from "./components/SearchHeader";

const BATCH_SIZE = 12;

function ResultsGrid({ children }: { children: React.ReactNode }) {
    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {children}
        </div>
    );
}

function EmptyState({
    icon: Icon,
    title,
    description,
}: {
    icon: typeof Search;
    title: string;
    description: string;
}) {
    return (
        <div className="flex flex-col items-center justify-center p-8 text-center bg-card border border-dashed border-border rounded-2xl my-4">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <Icon className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                {description}
            </p>
        </div>
    );
}

function SearchContent() {
    const searchParams = useSearchParams();
    const initialQuery = searchParams ? searchParams.get("q") || "" : "";
    const typeParam = searchParams ? searchParams.get("type") || "all" : "all";

    const [search, setSearch] = useState(initialQuery);
    const debouncedSearch = useDebounce(search, 300);

    const [activeTab, setActiveTab] = useState(
        typeParam === "venues"
            ? "venues"
            : typeParam === "fields"
              ? "fields"
              : "all"
    );
    const router = useRouter();

    const searchQuery =
        debouncedSearch.trim().length > 0 ? debouncedSearch.trim() : undefined;

    const {
        data: fieldsData,
        isLoading: isFieldsLoading,
        isFetchingNextPage: isFetchingNextFields,
        hasNextPage: hasNextFields,
        fetchNextPage: fetchNextFields,
    } = useInfinitePublicFields(BATCH_SIZE, searchQuery, false);

    const {
        data: venuesData,
        isLoading: isVenuesLoading,
        isFetchingNextPage: isFetchingNextVenues,
        hasNextPage: hasNextVenues,
        fetchNextPage: fetchNextVenues,
    } = useInfinitePublicVenues(BATCH_SIZE, searchQuery);

    const fieldsList = useMemo<FieldResponseSchema[]>(
        () =>
            deduplicateById(
                fieldsData?.pages.flatMap((page) => page.data) ?? []
            ),
        [fieldsData]
    );
    const venuesList = useMemo(
        () =>
            deduplicateById(
                venuesData?.pages.flatMap((page) => page.data) ?? []
            ),
        [venuesData]
    );

    const totalFields = fieldsData?.pages[0]?.meta?.total ?? fieldsList.length;
    const totalVenues = venuesData?.pages[0]?.meta?.total ?? venuesList.length;
    const loadedFieldPages = fieldsData?.pages.length ?? 0;
    const loadedVenuePages = venuesData?.pages.length ?? 0;

    const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            const newParams = new URLSearchParams(searchParams?.toString());
            if (search) newParams.set("q", search);
            else newParams.delete("q");
            router.push(`/search?${newParams.toString()}`);
        }
    };

    const previewFields = fieldsList.slice(0, 8);
    const previewVenues = venuesList.slice(0, 8);

    return (
        <div className="flex min-h-screen flex-col bg-background">
            <SearchHeader
                search={search}
                onSearchChange={setSearch}
                onSearchSubmit={handleSearch}
            />

            <div className="flex-1 w-full max-w-[1400px] mx-auto px-4 md:px-6 py-8">
                <div className="flex flex-col gap-2 mb-8">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                        {debouncedSearch
                            ? `Hasil pencarian untuk "${debouncedSearch}"`
                            : "Pencarian Lapangan & Venue"}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Temukan lapangan olahraga dan venue sesuai kata kunci
                        pencarian Anda.
                    </p>
                </div>

                <Tabs
                    defaultValue={activeTab}
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="w-full"
                >
                    <TabsList className="mb-8">
                        <TabsTrigger value="all" className="tabular-nums">
                            Semua Hasil ({totalFields + totalVenues})
                        </TabsTrigger>
                        <TabsTrigger value="fields" className="tabular-nums">
                            Lapangan ({totalFields})
                        </TabsTrigger>
                        <TabsTrigger value="venues" className="tabular-nums">
                            Venue ({totalVenues})
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="all" className="space-y-10">
                        {/* Fields Preview Section */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <h2 className="text-lg font-semibold flex items-center gap-2 tabular-nums">
                                    <Trophy className="h-5 w-5 text-primary" />
                                    Lapangan ({totalFields})
                                </h2>
                                {totalFields > previewFields.length && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setActiveTab("fields")}
                                        className="gap-1.5 text-xs font-semibold text-primary"
                                    >
                                        Lihat semua lapangan
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                            {isFieldsLoading ? (
                                <ResultsGrid>
                                    {Array.from({ length: 8 }).map((_, i) => (
                                        <FieldCardSkeleton key={i} />
                                    ))}
                                </ResultsGrid>
                            ) : previewFields.length > 0 ? (
                                <ResultsGrid>
                                    {previewFields.map((field) => (
                                        <FieldCard
                                            key={field.id}
                                            field={field}
                                        />
                                    ))}
                                </ResultsGrid>
                            ) : (
                                <EmptyState
                                    icon={Trophy}
                                    title="Tidak ada lapangan ditemukan"
                                    description={
                                        debouncedSearch
                                            ? `Tidak ada lapangan yang cocok dengan "${debouncedSearch}". Coba kata kunci lain.`
                                            : "Belum ada lapangan yang tersedia saat ini."
                                    }
                                />
                            )}
                        </div>

                        {/* Venues Preview Section */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <h2 className="text-lg font-semibold flex items-center gap-2 tabular-nums">
                                    <MapPin className="h-5 w-5 text-primary" />
                                    Venue &amp; Lokasi ({totalVenues})
                                </h2>
                                {totalVenues > previewVenues.length && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setActiveTab("venues")}
                                        className="gap-1.5 text-xs font-semibold text-primary"
                                    >
                                        Lihat semua venue
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                            {isVenuesLoading ? (
                                <ResultsGrid>
                                    {Array.from({ length: 8 }).map((_, i) => (
                                        <FieldCardSkeleton key={i} />
                                    ))}
                                </ResultsGrid>
                            ) : previewVenues.length > 0 ? (
                                <ResultsGrid>
                                    {previewVenues.map((venue) => (
                                        <VenueCard
                                            key={venue.id}
                                            venue={venue}
                                        />
                                    ))}
                                </ResultsGrid>
                            ) : (
                                <EmptyState
                                    icon={MapPin}
                                    title="Tidak ada venue ditemukan"
                                    description={
                                        debouncedSearch
                                            ? `Tidak ada venue yang cocok dengan "${debouncedSearch}". Coba gunakan nama kota atau nama venue.`
                                            : "Belum ada venue yang terdaftar saat ini."
                                    }
                                />
                            )}
                        </div>
                    </TabsContent>

                    <TabsContent value="fields">
                        {isFieldsLoading ? (
                            <ResultsGrid>
                                {Array.from({ length: BATCH_SIZE }).map(
                                    (_, i) => (
                                        <FieldCardSkeleton key={i} />
                                    )
                                )}
                            </ResultsGrid>
                        ) : fieldsList.length > 0 ? (
                            <>
                                <ResultsGrid>
                                    {fieldsList.map((field) => (
                                        <FieldCard
                                            key={field.id}
                                            field={field}
                                        />
                                    ))}
                                    {isFetchingNextFields &&
                                        Array.from({ length: 4 }).map(
                                            (_, i) => (
                                                <FieldCardSkeleton
                                                    key={`next-search-field-${i}`}
                                                />
                                            )
                                        )}
                                </ResultsGrid>
                                <ProgressiveLoadMore
                                    loadedCount={fieldsList.length}
                                    totalCount={totalFields}
                                    loadedPages={loadedFieldPages}
                                    hasNextPage={Boolean(hasNextFields)}
                                    isFetchingNextPage={isFetchingNextFields}
                                    onLoadMore={() => fetchNextFields()}
                                    itemLabel="lapangan"
                                    batchSize={BATCH_SIZE}
                                    maxAutoLoads={2}
                                    showScrollToTop={false}
                                />
                            </>
                        ) : (
                            <EmptyState
                                icon={Trophy}
                                title="Tidak ada lapangan ditemukan"
                                description={
                                    debouncedSearch
                                        ? `Tidak ada lapangan yang cocok dengan "${debouncedSearch}".`
                                        : "Belum ada lapangan yang terdaftar."
                                }
                            />
                        )}
                    </TabsContent>

                    <TabsContent value="venues">
                        {isVenuesLoading ? (
                            <ResultsGrid>
                                {Array.from({ length: BATCH_SIZE }).map(
                                    (_, i) => (
                                        <FieldCardSkeleton key={i} />
                                    )
                                )}
                            </ResultsGrid>
                        ) : venuesList.length > 0 ? (
                            <>
                                <ResultsGrid>
                                    {venuesList.map((venue) => (
                                        <VenueCard
                                            key={venue.id}
                                            venue={venue}
                                        />
                                    ))}
                                    {isFetchingNextVenues &&
                                        Array.from({ length: 4 }).map(
                                            (_, i) => (
                                                <FieldCardSkeleton
                                                    key={`next-search-venue-${i}`}
                                                />
                                            )
                                        )}
                                </ResultsGrid>
                                <ProgressiveLoadMore
                                    loadedCount={venuesList.length}
                                    totalCount={totalVenues}
                                    loadedPages={loadedVenuePages}
                                    hasNextPage={Boolean(hasNextVenues)}
                                    isFetchingNextPage={isFetchingNextVenues}
                                    onLoadMore={() => fetchNextVenues()}
                                    itemLabel="tempat olahraga"
                                    batchSize={BATCH_SIZE}
                                    maxAutoLoads={2}
                                    showScrollToTop={false}
                                />
                            </>
                        ) : (
                            <EmptyState
                                icon={MapPin}
                                title="Tidak ada venue ditemukan"
                                description={
                                    debouncedSearch
                                        ? `Tidak ada venue yang cocok dengan "${debouncedSearch}".`
                                        : "Belum ada venue yang terdaftar."
                                }
                            />
                        )}
                    </TabsContent>
                </Tabs>
            </div>
            {(fieldsList.length > 0 || venuesList.length > 0) && (
                <FloatingScrollToTop />
            )}
        </div>
    );
}

export default function SearchPage() {
    return (
        <Suspense
            fallback={
                <div className="p-8 text-center text-muted-foreground">
                    Memuat pencarian...
                </div>
            }
        >
            <SearchContent />
        </Suspense>
    );
}
