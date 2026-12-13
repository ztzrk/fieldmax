"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Search, Star, Trophy } from "lucide-react";
import { FieldResponseSchema } from "@/lib/schema/field.schema";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";

interface HeroSectionProps {
    sportTypes?: { id: string; name: string }[];
    featuredFields?: FieldResponseSchema[];
    statistics?: {
        venueCount: number;
        fieldCount: number;
        playerCount: number;
    };
    suggestions?: FieldResponseSchema[];
    searchValue: string;
    onSearchChange: (value: string) => void;
    isSearching: boolean;
    isHomeLoading?: boolean;
}

/**
 * HeroSection Component
 *
 * High-contrast two-column marketplace hero with unified keyword + sport
 * search bar, platform statistics, and a live featured-field visual grid.
 */
export function HeroSection({
    sportTypes,
    featuredFields = [],
    statistics,
    suggestions,
    searchValue,
    onSearchChange,
    isSearching,
    isHomeLoading = false,
}: HeroSectionProps) {
    const router = useRouter();
    const [selectedSport, setSelectedSport] = useState<string>("ALL");
    const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set());

    const markUrlFailed = (url: string) => {
        setFailedUrls((prev) => {
            if (prev.has(url)) return prev;
            const next = new Set(prev);
            next.add(url);
            return next;
        });
    };

    const triggerSearch = () => {
        const params = new URLSearchParams();
        const trimmed = searchValue.trim();
        if (trimmed) params.set("search", trimmed);
        if (selectedSport && selectedSport !== "ALL") {
            params.set("sport", selectedSport);
        }
        const qs = params.toString();
        router.push(qs ? `/fields?${qs}` : "/fields");
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            triggerSearch();
        }
    };

    const showcaseFields = (() => {
        const picked: FieldResponseSchema[] = [];
        const seenPhotos = new Set<string>();
        for (const field of featuredFields) {
            const url = field.photos?.[0]?.url;
            if (url && !seenPhotos.has(url)) {
                seenPhotos.add(url);
                picked.push(field);
                if (picked.length === 3) return picked;
            }
        }
        for (const field of featuredFields) {
            if (!picked.some((p) => p.id === field.id)) {
                picked.push(field);
                if (picked.length === 3) break;
            }
        }
        return picked;
    })();

    return (
        <section className="relative w-full border-b border-border bg-card/40">
            <div className="mx-auto w-full max-w-[1400px] px-4 md:px-6 py-10 md:py-14 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                    {/* Left Column: Headline, Unified Search & Sport Shortcuts */}
                    <div className="lg:col-span-7 space-y-6">
                        <div className="space-y-3">
                            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl text-foreground leading-[1.12]">
                                Cari Lapangan, Cek Jadwal,{" "}
                                <span className="text-primary">
                                    Langsung Main.
                                </span>
                            </h1>
                            <p className="max-w-[58ch] text-muted-foreground text-base sm:text-lg leading-relaxed">
                                Bandingkan tarif sesi, cek jam kosong secara
                                langsung, dan pesan lapangan olahraga pilihan di
                                sekitar Anda.
                            </p>
                        </div>

                        {/* Unified Search + Sport Selector */}
                        <div className="relative z-30 max-w-2xl">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-md focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-all">
                                <div className="flex flex-1 items-center gap-2.5 min-w-0 pl-3 pr-2">
                                    <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                                    <input
                                        type="search"
                                        aria-label="Cari nama lapangan atau tempat olahraga"
                                        placeholder="Cari lapangan atau venue..."
                                        className="w-full h-10 bg-transparent text-sm sm:text-base text-foreground placeholder:text-muted-foreground outline-none"
                                        value={searchValue}
                                        onChange={(e) =>
                                            onSearchChange(e.target.value)
                                        }
                                        onKeyDown={handleKeyDown}
                                    />
                                </div>

                                <div className="flex items-center gap-2 sm:border-l sm:border-border sm:pl-2">
                                    <Select
                                        value={selectedSport}
                                        onValueChange={setSelectedSport}
                                    >
                                        <SelectTrigger
                                            aria-label="Pilih cabang olahraga"
                                            className="h-10 w-full sm:w-[170px] rounded-xl border-border/70 bg-background/70 text-xs sm:text-sm font-medium"
                                        >
                                            <SelectValue placeholder="Semua Olahraga" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL">
                                                Semua Olahraga
                                            </SelectItem>
                                            {sportTypes?.map((type) => (
                                                <SelectItem
                                                    key={type.id}
                                                    value={type.id}
                                                >
                                                    {type.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    <Button
                                        type="button"
                                        onClick={triggerSearch}
                                        className="h-10 px-5 rounded-xl font-semibold shrink-0"
                                    >
                                        Cari
                                    </Button>
                                </div>
                            </div>

                            {/* Live Suggestions Dropdown */}
                            {searchValue.length > 0 && (
                                <div className="absolute top-full left-0 right-0 z-50 mt-2 rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden">
                                    {isSearching ? (
                                        <div className="p-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                                            <span>Mencari lapangan...</span>
                                        </div>
                                    ) : suggestions &&
                                      suggestions.length > 0 ? (
                                        <div className="p-2 space-y-1">
                                            {suggestions.map((field) => (
                                                <Link
                                                    key={field.id}
                                                    href={`/fields/${field.id}`}
                                                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-muted/70 transition-colors group"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="h-11 w-11 rounded-lg overflow-hidden bg-muted flex items-center justify-center shrink-0 border border-border/60">
                                                            {field.photos &&
                                                            field.photos[0] ? (
                                                                <Image
                                                                    src={
                                                                        field
                                                                            .photos[0]
                                                                            .url
                                                                    }
                                                                    alt={
                                                                        field.name
                                                                    }
                                                                    width={44}
                                                                    height={44}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            ) : (
                                                                <Trophy className="h-4 w-4 text-muted-foreground" />
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                                                                {field.name}
                                                            </p>
                                                            <p className="text-xs text-muted-foreground truncate">
                                                                {
                                                                    field.venue
                                                                        ?.name
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0 tabular-nums">
                                                        <span className="block text-[10px] text-muted-foreground">
                                                            Mulai dari
                                                        </span>
                                                        <span className="text-xs font-semibold text-primary">
                                                            {formatPrice(
                                                                field.pricePerHour
                                                            )}
                                                            /jam
                                                        </span>
                                                    </div>
                                                </Link>
                                            ))}
                                            <Link
                                                href={`/fields?search=${encodeURIComponent(
                                                    searchValue.trim()
                                                )}`}
                                                className="flex items-center justify-between p-2.5 rounded-xl hover:bg-muted/70 transition-colors border-t border-border/60 mt-1 text-xs font-medium text-primary"
                                            >
                                                <span>
                                                    Lihat semua hasil untuk
                                                    &ldquo;{searchValue}&rdquo;
                                                </span>
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </Link>
                                        </div>
                                    ) : (
                                        <div className="p-6 text-center text-sm text-muted-foreground">
                                            Tidak ditemukan lapangan untuk
                                            &ldquo;{searchValue}&rdquo;.
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Quick Sport Links */}
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href="/fields"
                                className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary"
                            >
                                Semua Olahraga
                            </Link>
                            {sportTypes?.slice(0, 6).map((type) => (
                                <Link
                                    key={type.id}
                                    href={`/fields?sport=${type.id}`}
                                    className="inline-flex items-center rounded-full border border-border/80 bg-background px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
                                >
                                    {type.name}
                                </Link>
                            ))}
                        </div>

                        {/* Platform Live Numbers */}
                        {statistics && (
                            <div className="pt-4 grid grid-cols-3 gap-4 sm:flex sm:flex-wrap sm:items-center sm:gap-8 border-t border-border/70">
                                <div>
                                    <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums">
                                        {statistics.venueCount.toLocaleString(
                                            "id-ID"
                                        )}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Tempat Olahraga
                                    </p>
                                </div>
                                <div className="hidden sm:block h-8 w-px bg-border" />
                                <div>
                                    <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums">
                                        {statistics.fieldCount.toLocaleString(
                                            "id-ID"
                                        )}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Lapangan Aktif
                                    </p>
                                </div>
                                <div className="hidden sm:block h-8 w-px bg-border" />
                                <div>
                                    <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums">
                                        {statistics.playerCount.toLocaleString(
                                            "id-ID"
                                        )}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Pemain Terdaftar
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Curated Featured Field Showcase */}
                    <div className="lg:col-span-5 hidden lg:block">
                        {isHomeLoading ? (
                            <div className="grid grid-cols-2 gap-3">
                                <Skeleton className="col-span-2 h-56 rounded-2xl" />
                                <Skeleton className="h-44 rounded-2xl" />
                                <Skeleton className="h-44 rounded-2xl" />
                            </div>
                        ) : showcaseFields.length > 0 ? (
                            <div className="grid grid-cols-2 gap-3">
                                {showcaseFields.map((field, idx) => {
                                    const activePhoto = field.photos?.find(
                                        (p) => !failedUrls.has(p.url)
                                    );
                                    return (
                                        <Link
                                            key={field.id}
                                            href={`/fields/${field.id}`}
                                            className={`group relative overflow-hidden rounded-2xl border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                                idx === 0
                                                    ? "col-span-2 h-56"
                                                    : "h-44"
                                            }`}
                                        >
                                            {activePhoto?.url ? (
                                                <Image
                                                    src={activePhoto.url}
                                                    alt={field.name}
                                                    fill
                                                    priority={idx === 0}
                                                    sizes="(max-width: 1280px) 40vw, 520px"
                                                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                                                    onError={() =>
                                                        markUrlFailed(
                                                            activePhoto.url
                                                        )
                                                    }
                                                />
                                            ) : (
                                                <ImagePlaceholder
                                                    variant="pattern"
                                                    icon={
                                                        <Trophy className="h-5 w-5 text-muted-foreground/70" />
                                                    }
                                                    className="pb-12"
                                                />
                                            )}

                                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

                                            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                                                <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                                                    {field.sportType.name}
                                                </span>
                                                {field.rating !== undefined &&
                                                    field.rating > 0 && (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm tabular-nums">
                                                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                                                            {field.rating.toFixed(
                                                                1
                                                            )}
                                                        </span>
                                                    )}
                                            </div>

                                            <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                                                <p className="font-semibold text-sm leading-snug line-clamp-1 group-hover:text-amber-300 transition-colors">
                                                    {field.name}
                                                </p>
                                                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-white/80">
                                                    <span className="inline-flex items-center gap-1 truncate">
                                                        <MapPin className="h-3 w-3 shrink-0" />
                                                        <span className="truncate">
                                                            {field.venue?.name}
                                                        </span>
                                                    </span>
                                                    <span className="shrink-0 font-semibold text-white tabular-nums">
                                                        Mulai{" "}
                                                        {formatPrice(
                                                            field.pricePerHour
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </section>
    );
}
