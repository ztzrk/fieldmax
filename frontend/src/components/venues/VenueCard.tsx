"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2, MapPin } from "lucide-react";
import { VenuePublicSchema } from "@fieldmax/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";

interface VenueCardProps {
    venue: VenuePublicSchema;
    priority?: boolean;
}

export function VenueCard({ venue, priority = false }: VenueCardProps) {
    const [imageError, setImageError] = useState(false);

    const locationLabel =
        [venue.district, venue.city].filter(Boolean).join(", ") ||
        venue.address ||
        "Lokasi belum dilengkapi";

    const managerName =
        venue.renter?.profile?.companyName || venue.renter?.fullName;

    return (
        <Link
            href={`/venues/${venue.id}`}
            className="block h-full cursor-pointer group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
            <Card className="h-full flex flex-col p-0 overflow-hidden rounded-2xl border-border/70 bg-card hover:border-primary/50 transition-all duration-200 hover:shadow-md">
                <div className="aspect-[4/3] w-full bg-muted relative overflow-hidden">
                    {venue.photos?.[0]?.url && !imageError ? (
                        <Image
                            src={venue.photos[0].url}
                            alt={venue.name}
                            fill
                            priority={priority}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            onError={() => setImageError(true)}
                        />
                    ) : (
                        <ImagePlaceholder
                            variant="pattern"
                            icon={<Building2 className="h-8 w-8 opacity-20" />}
                        />
                    )}

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

                    <div className="absolute top-3 left-3 z-10">
                        <Badge className="bg-background/90 text-foreground border border-border/50 shadow-xs backdrop-blur-sm text-[11px] font-medium tabular-nums">
                            {venue._count?.fields || 0} Lapangan
                        </Badge>
                    </div>
                </div>

                <CardContent className="p-4 flex flex-col flex-1 gap-3">
                    <div className="space-y-1">
                        <h3 className="font-semibold text-base leading-snug line-clamp-1 group-hover:text-primary transition-colors">
                            {venue.name}
                        </h3>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" />
                            <span className="truncate">{locationLabel}</span>
                        </div>
                    </div>

                    <div className="mt-auto pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground truncate tabular-nums">
                            {venue.bookingCount !== undefined
                                ? `${venue.bookingCount.toLocaleString("id-ID")} pesanan`
                                : managerName || "Venue terverifikasi"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground group-hover:text-primary transition-colors shrink-0">
                            Lihat Venue
                            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
