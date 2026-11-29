"use client";

import Link from "next/link";
import {
    ArrowDown,
    Building2,
    Clock,
    ExternalLink,
    MapPin,
    UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";

interface VenueInfoSidebarProps {
    name: string;
    address: string;
    district?: string | null;
    city?: string | null;
    province?: string | null;
    postalCode?: string | null;
    minFieldPrice?: number | null;
    maxFieldPrice?: number | null;
    fieldCount: number;
    todayScheduleText?: string | null;
    renterId?: string | null;
    renterName?: string | null;
}

/**
 * VenueInfoSidebar Component
 *
 * Sticky sidebar displaying venue starting prices, field count,
 * today's hours, full address with Google Maps link, manager info,
 * and a quick anchor jump to the venue's fields.
 */
export function VenueInfoSidebar({
    name,
    address,
    district,
    city,
    province,
    postalCode,
    minFieldPrice,
    maxFieldPrice,
    fieldCount,
    todayScheduleText,
    renterId,
    renterName,
}: VenueInfoSidebarProps) {
    const fullAddress = [address, district, city, province, postalCode]
        .filter(Boolean)
        .join(", ");

    const hasPrice =
        minFieldPrice !== undefined &&
        minFieldPrice !== null &&
        minFieldPrice > 0;
    const hasSpread =
        hasPrice &&
        maxFieldPrice !== undefined &&
        maxFieldPrice !== null &&
        maxFieldPrice > minFieldPrice;

    return (
        <>
            <aside className="lg:sticky lg:top-24 space-y-4">
                <div className="rounded-2xl border border-border bg-card shadow-lg overflow-hidden">
                    {/* Summary Header */}
                    <div className="p-5 sm:p-6 border-b border-border/70 bg-muted/25 space-y-2">
                        {hasPrice ? (
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Mulai dari
                                </p>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                                        {formatPrice(minFieldPrice)}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        / jam
                                    </span>
                                </div>
                                {hasSpread && (
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        Hingga {formatPrice(maxFieldPrice)} /
                                        jam tergantung lapangan
                                    </p>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Informasi Venue
                                </p>
                                <p className="text-xl font-bold tracking-tight text-foreground tabular-nums">
                                    {fieldCount} Lapangan Tersedia
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Details & Actions */}
                    <div className="p-5 sm:p-6 space-y-5">
                        <div className="space-y-4 text-sm">
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <Clock className="h-4 w-4" />
                                </div>
                                <div className="space-y-0.5 min-w-0">
                                    <p className="font-semibold text-foreground text-xs">
                                        Jam Buka Hari Ini
                                    </p>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {todayScheduleText ||
                                            "Tutup hari ini"}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <MapPin className="h-4 w-4" />
                                </div>
                                <div className="space-y-0.5 min-w-0">
                                    <p className="font-semibold text-foreground text-xs">
                                        Alamat
                                    </p>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        {fullAddress}
                                    </p>
                                </div>
                            </div>

                            {renterName && (
                                <div className="flex items-start gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <UserCheck className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5 min-w-0">
                                        <p className="font-semibold text-foreground text-xs">
                                            Pengelola
                                        </p>
                                        {renterId ? (
                                            <Link
                                                href={`/renters/${renterId}`}
                                                className="text-xs font-medium text-primary hover:underline truncate block"
                                            >
                                                {renterName}
                                            </Link>
                                        ) : (
                                            <p className="text-xs text-muted-foreground truncate">
                                                {renterName}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <Building2 className="h-4 w-4" />
                                </div>
                                <div className="space-y-0.5 min-w-0">
                                    <p className="font-semibold text-foreground text-xs">
                                        Kapasitas Lapangan
                                    </p>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {fieldCount} lapangan terdaftar
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2.5 pt-1">
                            {fieldCount > 0 && (
                                <Button
                                    size="lg"
                                    asChild
                                    className="w-full h-11 rounded-xl text-sm font-semibold"
                                >
                                    <a href="#lapangan">
                                        Pilih Lapangan ({fieldCount})
                                        <ArrowDown className="ml-2 h-4 w-4" />
                                    </a>
                                </Button>
                            )}

                            <Button
                                asChild
                                variant="outline"
                                className="w-full h-10 gap-2 rounded-xl text-xs font-medium"
                            >
                                <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                        `${name} ${fullAddress}`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <MapPin className="h-3.5 w-3.5 text-primary" />
                                    Buka di Google Maps
                                    <ExternalLink className="h-3.5 w-3.5 ml-auto text-muted-foreground" />
                                </a>
                            </Button>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Mobile / Tablet Sticky Bottom Bar */}
            {fieldCount > 0 && (
                <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pl-4 pr-18 py-3 backdrop-blur-md lg:hidden shadow-lg">
                    <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4">
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground">
                                {hasPrice ? "Mulai dari" : "Lapangan"}
                            </p>
                            <p className="truncate text-base font-bold text-foreground tabular-nums">
                                {hasPrice ? (
                                    <>
                                        {formatPrice(minFieldPrice)}
                                        <span className="text-xs font-normal text-muted-foreground">
                                            {" "}
                                            / jam
                                        </span>
                                    </>
                                ) : (
                                    `${fieldCount} Lapangan`
                                )}
                            </p>
                        </div>
                        <Button
                            size="default"
                            asChild
                            className="h-11 rounded-xl px-5 font-semibold shrink-0"
                        >
                            <a href="#lapangan">
                                Pilih Lapangan
                                <ArrowDown className="ml-1.5 h-4 w-4" />
                            </a>
                        </Button>
                    </div>
                </div>
            )}
        </>
    );
}
