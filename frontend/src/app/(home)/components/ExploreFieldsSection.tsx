"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldCard } from "@/components/fields/FieldCard";
import { FieldCardSkeleton } from "@/components/fields/FieldCardSkeleton";
import { useGetPublicFields } from "@/hooks/useFields";
import { SportType } from "@/lib/schema/sportType.schema";
import { cn } from "@/lib/utils";
import { FieldResponseSchema } from "@fieldmax/shared";

interface ExploreFieldsSectionProps {
    sportTypes?: SportType[];
}

/**
 * ExploreFieldsSection Component
 *
 * Interactive catalog preview allowing visitors to filter fields by sport
 * category and sort by base rate without leaving the home page.
 */
export function ExploreFieldsSection({
    sportTypes = [],
}: ExploreFieldsSectionProps) {
    const [selectedSportType, setSelectedSportType] = useState<
        string | undefined
    >(undefined);
    const [sortOrder, setSortOrder] = useState<"desc" | "asc" | undefined>(
        undefined
    );

    const { data: fieldsData, isLoading } = useGetPublicFields(
        1,
        8,
        undefined,
        false,
        selectedSportType,
        sortOrder ? "pricePerHour" : undefined,
        sortOrder
    );

    const fields = (fieldsData?.data || []) as FieldResponseSchema[];

    return (
        <section className="w-full py-10 md:py-12 bg-background">
            <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 space-y-6">
                {/* Header + Single-Row Sort Controls */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="space-y-1">
                        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Jelajahi Lapangan
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Saring berdasarkan cabang olahraga dan tarif dasar.
                        </p>
                    </div>

                    <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 self-start sm:self-auto">
                        {[
                            { label: "Rekomendasi", value: undefined },
                            { label: "Termurah", value: "asc" as const },
                            { label: "Tertinggi", value: "desc" as const },
                        ].map((option) => {
                            const active = sortOrder === option.value;
                            return (
                                <button
                                    key={option.label}
                                    type="button"
                                    onClick={() => setSortOrder(option.value)}
                                    className={cn(
                                        "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                                        active
                                            ? "bg-card text-foreground shadow-xs"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Clean Horizontal Scrollable Category Filter */}
                <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-2">
                    <button
                        type="button"
                        onClick={() => setSelectedSportType(undefined)}
                        className={cn(
                            "shrink-0 rounded-full px-4 py-1.5 text-xs font-medium border transition-colors",
                            selectedSportType === undefined
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
                        )}
                    >
                        Semua Olahraga
                    </button>
                    {sportTypes.map((type) => (
                        <button
                            key={type.id}
                            type="button"
                            onClick={() => setSelectedSportType(type.id)}
                            className={cn(
                                "shrink-0 rounded-full px-4 py-1.5 text-xs font-medium border transition-colors",
                                selectedSportType === type.id
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
                            )}
                        >
                            {type.name}
                        </button>
                    ))}
                </div>

                {/* 4-Column Field Grid */}
                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {[...Array(8)].map((_, i) => (
                            <FieldCardSkeleton key={i} />
                        ))}
                    </div>
                ) : fields.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {fields.map((field) => (
                            <FieldCard key={field.id} field={field} />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-14 rounded-2xl border border-dashed border-border bg-muted/20 text-muted-foreground">
                        <p className="text-sm font-medium">
                            Belum ada lapangan tersedia untuk cabang olahraga
                            ini.
                        </p>
                    </div>
                )}

                <div className="flex justify-center pt-2">
                    <Button
                        variant="outline"
                        size="lg"
                        asChild
                        className="rounded-xl px-7 gap-2 group font-medium"
                    >
                        <Link
                            href={
                                selectedSportType
                                    ? `/fields?sport=${selectedSportType}`
                                    : "/fields"
                            }
                        >
                            Lihat Semua Lapangan
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                    </Button>
                </div>
            </div>
        </section>
    );
}
