"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    Building2,
    ChevronRight,
    MapPin,
    Share2,
    Trophy,
    UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useGetPublicVenueById } from "@/hooks/useVenues";
import { Button } from "@/components/ui/button";
import { FieldCard } from "@/components/fields/FieldCard";
import { FieldResponseSchema } from "@/lib/schema/field.schema";
import { PhotoGalleryShowcase } from "@/components/shared/PhotoGalleryShowcase";
import {
    WeeklyScheduleGrid,
    formatScheduleTime,
} from "@/components/shared/fields/WeeklyScheduleGrid";
import { cn } from "@/lib/utils";
import { VenueInfoSidebar } from "./components/VenueInfoSidebar";
import { VenueDetailSkeleton } from "./components/VenueDetailSkeleton";

/**
 * VenueDetailPage Component
 *
 * Detailed view of a sports venue matching the FieldDetailPage architecture:
 * breadcrumb bar, headline-first header with inline metadata, bento gallery
 * with lightbox, venue overview, 7-day weekly schedule, sport-filterable
 * field catalog, and sticky info sidebar.
 */
export default function VenueDetailPage() {
    const params = useParams();
    const venueId = params.venueId as string;
    const [selectedSportFilter, setSelectedSportFilter] = useState<string>("ALL");

    const { data: venue, isLoading, isError } = useGetPublicVenueById(venueId);

    const approvedFields = useMemo(() => {
        if (!venue?.fields) return [];
        return venue.fields.filter(
            (f) => !f.status || f.status === "APPROVED"
        );
    }, [venue?.fields]);

    const sportTypesInVenue = useMemo(() => {
        const names = new Set<string>();
        for (const f of approvedFields) {
            if (f.sportTypeName) names.add(f.sportTypeName);
        }
        return Array.from(names).sort();
    }, [approvedFields]);

    const visibleFields = useMemo(() => {
        if (selectedSportFilter === "ALL") return approvedFields;
        return approvedFields.filter(
            (f) => f.sportTypeName === selectedSportFilter
        );
    }, [approvedFields, selectedSportFilter]);

    if (isLoading) return <VenueDetailSkeleton />;
    if (isError || !venue) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
                <h2 className="text-xl font-semibold">
                    Tempat olahraga tidak ditemukan
                </h2>
                <p className="text-sm text-muted-foreground max-w-md">
                    Tempat olahraga yang Anda cari mungkin tidak aktif atau
                    tautannya tidak valid.
                </p>
                <Button variant="outline" asChild className="rounded-xl">
                    <Link href="/venues">Jelajahi Tempat Olahraga Lainnya</Link>
                </Button>
            </div>
        );
    }

    const schedules = venue.schedules || [];
    const todayDayOfWeek = new Date().getDay();
    const todaySchedule = schedules.find((s) => s.dayOfWeek === todayDayOfWeek);
    const todayScheduleText = todaySchedule
        ? `${formatScheduleTime(
              todaySchedule.openTime,
              todaySchedule.openMinute
          )} – ${formatScheduleTime(
              todaySchedule.closeTime,
              todaySchedule.closeMinute,
              true
          )}`
        : null;

    const fieldPrices = approvedFields
        .map((f) => f.pricePerHour)
        .filter((p): p is number => typeof p === "number" && p > 0);
    const minFieldPrice =
        fieldPrices.length > 0 ? Math.min(...fieldPrices) : null;
    const maxFieldPrice =
        fieldPrices.length > 0 ? Math.max(...fieldPrices) : null;

    const locationShort = [venue.district, venue.city]
        .filter(Boolean)
        .join(", ");

    const handleShare = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success("Tautan venue berhasil disalin!");
        } catch {
            toast.error("Gagal menyalin tautan.");
        }
    };

    return (
        <div className="container max-w-[1360px] mx-auto py-6 sm:py-8 px-4 md:px-6 min-h-screen bg-background pb-28 lg:pb-20">
            {/* Breadcrumb & Share Action */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted-foreground"
                >
                    <Link
                        href="/"
                        className="hover:text-foreground transition-colors"
                    >
                        Beranda
                    </Link>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    <Link
                        href="/venues"
                        className="hover:text-foreground transition-colors"
                    >
                        Tempat Olahraga
                    </Link>
                    {venue.city && (
                        <>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                            <span>{venue.city}</span>
                        </>
                    )}
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-medium text-foreground truncate max-w-[200px] sm:max-w-xs">
                        {venue.name}
                    </span>
                </nav>

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleShare}
                    className="h-8 gap-1.5 rounded-full text-xs font-medium"
                >
                    <Share2 className="h-3.5 w-3.5" />
                    Bagikan
                </Button>
            </div>

            {/* Above-the-Fold Header */}
            <header className="mb-6 space-y-2.5">
                <h1 className="text-2xl sm:text-3xl xl:text-4xl font-bold tracking-tight text-foreground">
                    {venue.name}
                </h1>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span>{locationShort || venue.address}</span>
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <a
                        href="#lapangan"
                        className="font-medium text-foreground hover:text-primary transition-colors tabular-nums"
                    >
                        {approvedFields.length} Lapangan Tersedia
                    </a>
                    {todayScheduleText && (
                        <>
                            <span aria-hidden="true">&middot;</span>
                            <span className="tabular-nums">
                                Buka hari ini {todayScheduleText}
                            </span>
                        </>
                    )}
                    {venue.renter?.fullName && (
                        <>
                            <span aria-hidden="true">&middot;</span>
                            {venue.renterId ? (
                                <Link
                                    href={`/renters/${venue.renterId}`}
                                    className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                                >
                                    <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                    <span className="underline-offset-4 hover:underline">
                                        {venue.renter.fullName}
                                    </span>
                                </Link>
                            ) : (
                                <span>{venue.renter.fullName}</span>
                            )}
                        </>
                    )}
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10 relative items-start">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-10 min-w-0">
                    {/* Photo Gallery Showcase */}
                    <PhotoGalleryShowcase
                        photos={venue.photos || []}
                        title={venue.name}
                        subtitle={venue.city || undefined}
                        emptyIcon={
                            <Building2 className="h-20 w-20 text-muted-foreground/25" />
                        }
                    />

                    {/* About Venue */}
                    <section className="rounded-2xl border border-border bg-card p-6 space-y-3">
                        <h2 className="text-lg font-semibold text-foreground">
                            Tentang Tempat Olahraga Ini
                        </h2>
                        <p className="text-muted-foreground leading-relaxed whitespace-pre-line text-sm sm:text-base max-w-[72ch]">
                            {venue.description ||
                                "Belum ada deskripsi khusus untuk tempat olahraga ini."}
                        </p>
                    </section>

                    {/* Weekly Operating Schedule */}
                    <WeeklyScheduleGrid
                        schedules={schedules}
                        emptyText="Belum ada jadwal operasional yang diatur untuk tempat olahraga ini."
                    />

                    {/* Available Fields Catalog */}
                    <section
                        id="lapangan"
                        className="space-y-5 scroll-mt-24"
                    >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1">
                                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground tabular-nums">
                                    Lapangan Tersedia ({approvedFields.length})
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Pilih lapangan untuk melihat jadwal kosong
                                    dan tarif per jam.
                                </p>
                            </div>
                        </div>

                        {sportTypesInVenue.length > 1 && (
                            <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setSelectedSportFilter("ALL")
                                    }
                                    className={cn(
                                        "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors",
                                        selectedSportFilter === "ALL"
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
                                    )}
                                >
                                    Semua ({approvedFields.length})
                                </button>
                                {sportTypesInVenue.map((sport) => (
                                    <button
                                        key={sport}
                                        type="button"
                                        onClick={() =>
                                            setSelectedSportFilter(sport)
                                        }
                                        className={cn(
                                            "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors",
                                            selectedSportFilter === sport
                                                ? "border-primary bg-primary text-primary-foreground"
                                                : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
                                        )}
                                    >
                                        {sport}
                                    </button>
                                ))}
                            </div>
                        )}

                        {visibleFields.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                {visibleFields.map((field) => (
                                    <FieldCard
                                        key={field.id}
                                        field={
                                            {
                                                ...field,
                                                sportType: {
                                                    id: "",
                                                    name:
                                                        field.sportTypeName ||
                                                        "Olahraga",
                                                },
                                                venue: {
                                                    name: venue.name,
                                                    city:
                                                        venue.city ?? undefined,
                                                },
                                                status: "APPROVED",
                                                isClosed: false,
                                                pricePerHour:
                                                    field.pricePerHour ?? 0,
                                            } as FieldResponseSchema
                                        }
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-2xl border border-dashed border-border">
                                <Trophy className="h-10 w-10 mx-auto mb-3 opacity-25" />
                                <p className="text-sm font-medium">
                                    Belum ada lapangan tersedia di tempat
                                    olahraga ini.
                                </p>
                            </div>
                        )}
                    </section>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-4">
                    <VenueInfoSidebar
                        name={venue.name}
                        address={venue.address}
                        district={venue.district}
                        city={venue.city}
                        province={venue.province}
                        postalCode={venue.postalCode}
                        minFieldPrice={minFieldPrice}
                        maxFieldPrice={maxFieldPrice}
                        fieldCount={approvedFields.length}
                        todayScheduleText={todayScheduleText}
                        renterId={venue.renterId}
                        renterName={venue.renter?.fullName}
                    />
                </div>
            </div>
        </div>
    );
}
