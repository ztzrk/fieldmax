"use client";

import { useState } from "react";
import { useGetAllFields } from "@/hooks/useFields";
import { useGetHomeData } from "@/hooks/useHome";
import { useDebounce } from "@/hooks/useDebounce";
import { FieldCardSkeleton } from "@/components/fields/FieldCardSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

import { HeroSection } from "./(home)/components/HeroSection";
import { FeaturedFields } from "./(home)/components/FeaturedFields";
import { FeaturedVenues } from "./(home)/components/FeaturedVenues";
import { ExploreFieldsSection } from "./(home)/components/ExploreFieldsSection";
import { RenterCTA } from "./(home)/components/RenterCTA";

/**
 * Home Component
 *
 * Landing page displaying hero search with live showcase, featured fields,
 * popular venues, interactive catalog preview, and partner CTA.
 */
export default function Home() {
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);

    const { data: homeData, isLoading: isHomeLoading } = useGetHomeData();

    const { data: suggestions, isLoading: isSuggestionsLoading } =
        useGetAllFields(
            1,
            5,
            debouncedSearch.length > 0 ? debouncedSearch : undefined,
            "APPROVED",
            false
        );

    const isSearching =
        isSuggestionsLoading ||
        (search !== debouncedSearch && search.length > 0);

    return (
        <div className="flex flex-col bg-background">
            <HeroSection
                sportTypes={homeData?.sportTypes}
                featuredFields={homeData?.featuredFields}
                statistics={homeData?.statistics}
                suggestions={suggestions?.data}
                searchValue={search}
                onSearchChange={setSearch}
                isSearching={isSearching}
                isHomeLoading={isHomeLoading}
            />

            {isHomeLoading ? (
                <section className="w-full py-12 bg-background">
                    <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 space-y-6">
                        <div className="space-y-2">
                            <Skeleton className="h-7 w-64 rounded" />
                            <Skeleton className="h-4 w-80 max-w-full rounded" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            {[...Array(4)].map((_, i) => (
                                <FieldCardSkeleton key={i} />
                            ))}
                        </div>
                    </div>
                </section>
            ) : (
                <>
                    <FeaturedFields
                        fields={homeData?.featuredFields || []}
                    />

                    <FeaturedVenues
                        venues={homeData?.featuredVenues || []}
                    />

                    <ExploreFieldsSection
                        sportTypes={homeData?.sportTypes || []}
                    />

                    <RenterCTA />
                </>
            )}
        </div>
    );
}
