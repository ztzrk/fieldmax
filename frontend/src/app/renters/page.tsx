"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    ArrowRight,
    Building2,
    Globe,
    Search,
    Users,
} from "lucide-react";
import { useInfinitePublicRenters } from "@/hooks/useGetPublicRenter";
import { useDebounce } from "@/hooks/useDebounce";
import { PublicRenterItem } from "@/services/renter.service";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ProgressiveLoadMore } from "@/components/shared/ProgressiveLoadMore";
import { deduplicateById } from "@/lib/utils";

const BATCH_SIZE = 12;

function RenterCardSkeleton() {
    return (
        <Card className="rounded-2xl border-border/70 bg-card p-5 space-y-4">
            <div className="flex items-center gap-3.5">
                <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
                <div className="space-y-2 flex-1 min-w-0">
                    <Skeleton className="h-4 w-3/4 rounded" />
                    <Skeleton className="h-3 w-1/2 rounded" />
                </div>
            </div>
            <Skeleton className="h-9 w-full rounded" />
            <div className="pt-3 border-t border-border/50 flex justify-between">
                <Skeleton className="h-3.5 w-20 rounded" />
                <Skeleton className="h-3.5 w-16 rounded" />
            </div>
        </Card>
    );
}

export default function PublicRentersPage() {
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 300);

    const {
        data,
        isLoading,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
    } = useInfinitePublicRenters(
        BATCH_SIZE,
        debouncedSearch.trim() || undefined
    );

    const renters = useMemo<PublicRenterItem[]>(
        () =>
            deduplicateById(data?.pages.flatMap((page) => page.data) ?? []),
        [data]
    );
    const total = data?.pages[0]?.meta?.total ?? 0;
    const loadedPages = data?.pages.length ?? 0;

    return (
        <div className="bg-background pb-16">
            {/* Clean Editorial Header */}
            <section className="border-b border-border bg-card/40">
                <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 py-8 md:py-10">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                        <div className="space-y-2 max-w-2xl">
                            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                                Mitra Pengelola FieldMax
                            </h1>
                            <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                                Jelajahi pengelola tempat olahraga tepercaya dan
                                temukan venue favorit di berbagai kota.
                            </p>
                        </div>

                        <div className="relative w-full lg:w-96">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                type="search"
                                aria-label="Cari nama mitra"
                                placeholder="Cari nama mitra..."
                                className="pl-10 h-11 rounded-xl bg-card"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Grid */}
            <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 pt-8 space-y-6">
                {!isLoading && (
                    <p className="text-sm text-muted-foreground tabular-nums">
                        {total.toLocaleString("id-ID")} mitra terdaftar
                    </p>
                )}

                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                        {Array.from({ length: BATCH_SIZE }).map((_, i) => (
                            <RenterCardSkeleton key={i} />
                        ))}
                    </div>
                ) : renters.length === 0 ? (
                    <div className="text-center py-20 border border-dashed border-border rounded-2xl bg-card/50">
                        <div className="mx-auto h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
                            <Users className="h-7 w-7 text-muted-foreground" />
                        </div>
                        <h3 className="text-lg font-semibold text-foreground">
                            Mitra tidak ditemukan
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1">
                            Coba gunakan kata kunci pencarian lain.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                            {renters.map((renter) => {
                                const profile = renter.profile;
                                const displayName =
                                    profile?.companyName || renter.fullName;
                                const logo =
                                    profile?.companyLogoUrl ||
                                    profile?.profilePictureUrl ||
                                    undefined;
                                const venueCount = renter._count?.venues ?? 0;

                                return (
                                    <Link
                                        key={renter.id}
                                        href={`/renters/${renter.id}`}
                                        className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    >
                                        <Card className="h-full rounded-2xl border-border/70 bg-card hover:border-primary/50 hover:shadow-md transition-all duration-200">
                                            <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                                                <div className="space-y-3.5">
                                                    <div className="flex items-center gap-3.5 min-w-0">
                                                        <Avatar className="h-12 w-12 rounded-xl border border-border/80 shrink-0">
                                                            <AvatarImage
                                                                src={logo}
                                                                alt={
                                                                    displayName
                                                                }
                                                                className="object-cover"
                                                            />
                                                            <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-semibold text-base">
                                                                {displayName
                                                                    .slice(0, 2)
                                                                    .toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <h3 className="font-semibold text-base truncate text-foreground group-hover:text-primary transition-colors">
                                                                {displayName}
                                                            </h3>
                                                            <div className="inline-flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground tabular-nums">
                                                                <Building2 className="h-3.5 w-3.5 text-muted-foreground/80 shrink-0" />
                                                                <span>
                                                                    {venueCount}{" "}
                                                                    Tempat
                                                                    Olahraga
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                                                        {profile?.companyDescription ||
                                                            "Mitra penyedia fasilitas olahraga di FieldMax."}
                                                    </p>
                                                </div>

                                                <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs">
                                                    {profile?.companyWebsite ? (
                                                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                                                            <Globe className="h-3.5 w-3.5" />
                                                            Website tersedia
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            Profil Mitra
                                                        </span>
                                                    )}
                                                    <span className="inline-flex items-center gap-1 font-semibold text-foreground group-hover:text-primary transition-colors shrink-0">
                                                        Lihat Venue
                                                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                                                    </span>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </Link>
                                );
                            })}
                            {isFetchingNextPage &&
                                Array.from({ length: 4 }).map((_, i) => (
                                    <RenterCardSkeleton
                                        key={`next-renter-skeleton-${i}`}
                                    />
                                ))}
                        </div>

                        <ProgressiveLoadMore
                            loadedCount={renters.length}
                            totalCount={total}
                            loadedPages={loadedPages}
                            hasNextPage={Boolean(hasNextPage)}
                            isFetchingNextPage={isFetchingNextPage}
                            onLoadMore={() => fetchNextPage()}
                            itemLabel="mitra"
                            batchSize={BATCH_SIZE}
                            maxAutoLoads={2}
                        />
                    </>
                )}
            </div>
        </div>
    );
}
