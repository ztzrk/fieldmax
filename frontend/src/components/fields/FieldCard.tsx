"use client";

import Link from "next/link";
import { ArrowRight, MapPin, RotateCcw, Star, Trophy } from "lucide-react";
import { FieldResponseSchema } from "@fieldmax/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CardImageCarousel } from "@/components/shared/CardImageCarousel";
import { resolveFieldRefundPolicy } from "@/lib/refundPolicy";
import { formatPrice } from "@/lib/utils";

interface FieldCardProps {
    field: FieldResponseSchema;
    priority?: boolean;
}

export function FieldCard({ field, priority = false }: FieldCardProps) {
    const refundPolicy = resolveFieldRefundPolicy(field);

    return (
        <Link
            href={`/fields/${field.id}`}
            className="block h-full cursor-pointer group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
            <Card className="h-full flex flex-col p-0 overflow-hidden rounded-2xl border-border/70 bg-card hover:border-primary/50 transition-all duration-200 hover:shadow-md">
                <div className="relative">
                    <CardImageCarousel
                        photos={field.photos}
                        alt={field.name}
                        priority={priority}
                        placeholderIcon={
                            <Trophy className="h-8 w-8 opacity-20" />
                        }
                    />

                    <div className="absolute top-3 left-3 z-10 pointer-events-none">
                        <Badge className="bg-background/90 text-foreground border border-border/50 shadow-xs backdrop-blur-sm text-[11px] font-medium">
                            {field.sportType?.name || "Olahraga"}
                        </Badge>
                    </div>

                    {field.isClosed ? (
                        <div className="absolute top-3 right-3 z-10 pointer-events-none">
                            <Badge variant="destructive" className="text-[11px]">
                                Tutup
                            </Badge>
                        </div>
                    ) : (
                        refundPolicy.isRefundable && (
                            <div className="absolute top-3 right-3 z-10 pointer-events-none">
                                <Badge className="bg-background/90 text-foreground border border-border/50 shadow-xs backdrop-blur-sm text-[11px] font-medium gap-1">
                                    <RotateCcw className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    Bisa Refund
                                </Badge>
                            </div>
                        )
                    )}
                </div>

                <CardContent className="p-4 flex flex-col flex-1 gap-3">
                    <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold text-base leading-snug line-clamp-1 group-hover:text-primary transition-colors">
                                {field.name}
                            </h3>
                            {field.rating !== undefined && (
                                <div className="flex items-center gap-1 shrink-0 pt-0.5 text-xs font-medium tabular-nums">
                                    <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                                    <span>
                                        {field.rating > 0
                                            ? field.rating.toFixed(1)
                                            : "Baru"}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" />
                            <span className="truncate">
                                {field.venue?.name}
                                {field.venue?.city
                                    ? ` · ${field.venue.city}`
                                    : ""}
                            </span>
                        </div>
                    </div>

                    <div className="mt-auto pt-3 border-t border-border/60 flex items-end justify-between gap-2">
                        <div className="min-w-0">
                            <span className="block text-[11px] font-medium text-muted-foreground leading-none mb-1">
                                Mulai dari
                            </span>
                            <div className="flex items-baseline gap-1 tabular-nums">
                                <span className="text-base font-bold text-primary">
                                    {formatPrice(field.pricePerHour)}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    / jam
                                </span>
                            </div>
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground group-hover:text-primary transition-colors shrink-0 pb-0.5">
                            Pesan
                            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
