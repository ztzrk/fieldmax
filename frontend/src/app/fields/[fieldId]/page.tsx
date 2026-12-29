"use client";

import { useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useParams } from "next/navigation";
import {
    Building2,
    ChevronRight,
    ExternalLink,
    MapPin,
    Share2,
    Star,
} from "lucide-react";
import { toast } from "sonner";
import { useGetFieldById } from "@/hooks/useFields";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookingModal } from "@/components/bookings/BookingModal";
import { ReviewList } from "@/components/reviews/ReviewList";
import { FieldDetailSkeleton } from "./components/FieldDetailSkeleton";
import { FieldGallery } from "./components/FieldGallery";
import {
    FieldSchedulePricing,
    formatScheduleTime,
} from "./components/FieldSchedulePricing";
import { FieldRatingSummary } from "./components/FieldRatingSummary";
import { FieldBookingSidebar } from "./components/FieldBookingSidebar";
import { resolveFieldRefundPolicy } from "@/lib/refundPolicy";
import { getMidtransSnapUrl } from "@/lib/midtrans";

/**
 * FieldDetailPage Component
 *
 * Detailed view of a specific field featuring above-the-fold identity header,
 * interactive photo gallery with lightbox, weekly schedule & dynamic pricing tiers,
 * venue location card, rating distribution, reviews, and live slot booking sidebar.
 */
export default function FieldDetailPage() {
    const params = useParams();
    const { user } = useAuth();
    const fieldId = params.fieldId as string;

    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    const [prefillDate, setPrefillDate] = useState<string | undefined>(
        undefined
    );
    const [prefillTime, setPrefillTime] = useState<string | null>(null);

    const [page, setPage] = useState(1);
    const [selectedRatings, setSelectedRatings] = useState<number[]>([]);

    const {
        data: field,
        isLoading,
        isError,
    } = useGetFieldById(fieldId, page, 10, selectedRatings);

    if (isLoading) return <FieldDetailSkeleton />;
    if (isError || !field) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
                <h2 className="text-xl font-semibold">
                    Lapangan tidak ditemukan
                </h2>
                <p className="text-sm text-muted-foreground max-w-md">
                    Lapangan yang Anda cari mungkin sudah dihapus atau tautan
                    tidak valid.
                </p>
                <Button variant="outline" asChild className="rounded-xl">
                    <Link href="/fields">Jelajahi Lapangan Lainnya</Link>
                </Button>
            </div>
        );
    }

    const effectiveSchedules =
        field.schedules && field.schedules.length > 0
            ? field.schedules
            : field.venue.schedules || [];
    const hasFieldOverride = Boolean(
        field.schedules && field.schedules.length > 0
    );

    const todayDayOfWeek = new Date().getDay();
    const todaySchedule = effectiveSchedules.find(
        (s) => s.dayOfWeek === todayDayOfWeek
    );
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

    const activePricingRules = (field.pricingRules || []).filter(
        (r) => r.isActive
    );
    const allPrices = [
        field.pricePerHour,
        ...activePricingRules.map((r) => r.pricePerHour),
    ];
    const minPrice = Math.min(...allPrices);
    const maxPrice = Math.max(...allPrices);

    const venueLocationParts = [
        field.venue.address,
        field.venue.district,
        field.venue.city,
        field.venue.province,
    ].filter(Boolean);
    const venueFullAddress = venueLocationParts.join(", ");

    const handleBook = (initialDate?: string, initialTime?: string) => {
        if (user && user.role !== "USER") {
            toast.error("Pemesanan hanya dapat dilakukan oleh pengguna (User).");
            return;
        }
        setPrefillDate(initialDate);
        setPrefillTime(initialTime ?? null);
        setIsBookingModalOpen(true);
    };

    const handleShare = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success("Tautan lapangan berhasil disalin!");
        } catch {
            toast.error("Gagal menyalin tautan.");
        }
    };

    const handleToggleRating = (rating: number) => {
        setPage(1);
        setSelectedRatings((prev) =>
            prev.includes(rating)
                ? prev.filter((r) => r !== rating)
                : [...prev, rating]
        );
    };

    return (
        <div className="container max-w-[1360px] mx-auto py-6 sm:py-8 px-4 md:px-6 min-h-screen bg-background pb-28 lg:pb-20">
            <Script
                src={getMidtransSnapUrl()}
                data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
            />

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
                        href="/fields"
                        className="hover:text-foreground transition-colors"
                    >
                        Lapangan
                    </Link>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    <Link
                        href={`/venues/${field.venue.id}`}
                        className="hover:text-foreground transition-colors truncate max-w-[180px] sm:max-w-[260px]"
                    >
                        {field.venue.name}
                    </Link>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-medium text-foreground truncate max-w-[180px] sm:max-w-xs">
                        {field.name}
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
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl sm:text-3xl xl:text-4xl font-bold tracking-tight text-foreground">
                        {field.name}
                    </h1>
                    {field.isClosed && (
                        <Badge
                            variant="destructive"
                            className="rounded-md px-2.5 py-0.5 text-xs font-medium"
                        >
                            Tutup Sementara
                        </Badge>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                    <a
                        href="#ulasan"
                        className="inline-flex items-center gap-1 text-foreground hover:text-primary transition-colors"
                    >
                        <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                        <span className="font-semibold tabular-nums">
                            {field.rating ? field.rating.toFixed(1) : "Baru"}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                            ({field.reviewCount || 0} ulasan)
                        </span>
                    </a>
                    <span aria-hidden="true">&middot;</span>
                    <span className="font-medium text-foreground">
                        {field.sportType.name}
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <Link
                        href={`/venues/${field.venue.id}`}
                        className="inline-flex items-center gap-1.5 hover:text-primary transition-colors"
                    >
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="underline-offset-4 hover:underline">
                            {field.venue.name}
                        </span>
                    </Link>
                    {field.venue.city && (
                        <>
                            <span aria-hidden="true">&middot;</span>
                            <span>
                                {[field.venue.district, field.venue.city]
                                    .filter(Boolean)
                                    .join(", ")}
                            </span>
                        </>
                    )}
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10 relative items-start">
                {/* Left Column: Gallery, Details, Schedule/Pricing, Location & Reviews */}
                <div className="lg:col-span-8 space-y-10 min-w-0">
                    {/* Photo Gallery */}
                    <FieldGallery
                        photos={field.photos || []}
                        fieldName={field.name}
                        sportTypeName={field.sportType.name}
                    />

                    {/* Description & Venue Quick Strip */}
                    <section className="rounded-2xl border border-border bg-card p-6 space-y-5">
                        <div className="space-y-2.5">
                            <h2 className="text-lg font-semibold text-foreground">
                                Tentang Lapangan Ini
                            </h2>
                            <p className="text-muted-foreground leading-relaxed whitespace-pre-line text-sm sm:text-base max-w-[72ch]">
                                {field.description ||
                                    "Belum ada deskripsi khusus untuk lapangan ini."}
                            </p>
                        </div>

                        <div className="pt-4 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3 min-w-0">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <MapPin className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 space-y-0.5">
                                    <p className="text-sm font-semibold text-foreground truncate">
                                        {field.venue.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        {venueFullAddress ||
                                            "Lihat detail alamat di halaman tempat olahraga."}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {venueFullAddress && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="h-9 rounded-xl gap-1.5 text-xs font-medium"
                                    >
                                        <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                                `${field.venue.name} ${venueFullAddress}`
                                            )}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            Google Maps
                                            <ExternalLink className="h-3.5 w-3.5" />
                                        </a>
                                    </Button>
                                )}
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    asChild
                                    className="h-9 rounded-xl text-xs font-medium"
                                >
                                    <Link href={`/venues/${field.venue.id}`}>
                                        Profil Tempat Olahraga
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </section>

                    {/* Weekly Schedule, Pricing Tiers & Upcoming Blocks */}
                    <FieldSchedulePricing
                        schedules={effectiveSchedules}
                        hasFieldOverride={hasFieldOverride}
                        basePricePerHour={field.pricePerHour}
                        pricingRules={field.pricingRules || []}
                        upcomingBlocks={field.blocks || []}
                    />

                    {/* Reviews Section */}
                    <section
                        id="ulasan"
                        className="rounded-2xl border border-border bg-card p-6 space-y-6 scroll-mt-24"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-xl font-semibold tracking-tight text-foreground">
                                Ulasan &amp; Penilaian
                            </h2>
                            <span className="text-sm text-muted-foreground tabular-nums">
                                {field.reviewCount || 0} ulasan tercatat
                            </span>
                        </div>

                        <FieldRatingSummary
                            rating={field.rating || 0}
                            reviewCount={field.reviewCount || 0}
                            ratingCounts={
                                field.ratingCounts as
                                    | Record<string, number>
                                    | undefined
                            }
                            selectedRatings={selectedRatings}
                            onToggleRating={handleToggleRating}
                        />

                        <ReviewList
                            reviews={field.reviews?.data || []}
                            meta={field.reviews?.meta}
                            onPageChange={setPage}
                            onRatingChange={handleToggleRating}
                            onClearFilter={() => {
                                setPage(1);
                                setSelectedRatings([]);
                            }}
                            selectedRatings={selectedRatings}
                        />
                    </section>
                </div>

                {/* Right Column: Interactive Sticky Booking Card */}
                <div className="lg:col-span-4">
                    <FieldBookingSidebar
                        fieldId={fieldId}
                        pricePerHour={field.pricePerHour}
                        minPrice={minPrice}
                        maxPrice={maxPrice}
                        hasDynamicPricing={activePricingRules.length > 0}
                        todayScheduleText={todayScheduleText}
                        isClosed={field.isClosed}
                        isRoleRestricted={Boolean(
                            user && user.role !== "USER"
                        )}
                        isRefundable={
                            resolveFieldRefundPolicy(field).isRefundable
                        }
                        refundDeadlineHours={
                            resolveFieldRefundPolicy(field).refundDeadlineHours
                        }
                        onBook={handleBook}
                    />
                </div>
            </div>

            <BookingModal
                fieldId={fieldId}
                fieldName={field.name}
                venueName={field.venue.name}
                pricePerHour={field.pricePerHour}
                isRefundable={resolveFieldRefundPolicy(field).isRefundable}
                refundDeadlineHours={
                    resolveFieldRefundPolicy(field).refundDeadlineHours
                }
                isOpen={isBookingModalOpen}
                onClose={() => setIsBookingModalOpen(false)}
                initialDate={prefillDate}
                initialTime={prefillTime}
            />
        </div>
    );
}
