"use client";

import { Star } from "lucide-react";
import { StarRating } from "@/components/reviews/StarRating";
import { cn } from "@/lib/utils";

interface FieldRatingSummaryProps {
    rating: number;
    reviewCount: number;
    ratingCounts?: Record<string, number>;
    selectedRatings: number[];
    onToggleRating: (rating: number) => void;
}

/**
 * FieldRatingSummary Component
 *
 * Displays overall score and interactive 5-to-1 star distribution bars
 * synced with the review filter state.
 */
export function FieldRatingSummary({
    rating,
    reviewCount,
    ratingCounts,
    selectedRatings,
    onToggleRating,
}: FieldRatingSummaryProps) {
    if (reviewCount <= 0) {
        return null;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 rounded-xl bg-muted/40 p-4 sm:p-5">
            <div className="sm:col-span-4 flex flex-col justify-center sm:border-r sm:border-border/60 sm:pr-4">
                <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums">
                        {rating.toFixed(1)}
                    </span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                        / 5.0
                    </span>
                </div>
                <StarRating rating={Math.round(rating)} size={16} className="mt-1.5" />
                <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    Berdasarkan {reviewCount} ulasan pemain
                </p>
            </div>

            <div className="sm:col-span-8 space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                    const count = ratingCounts?.[String(star)] ?? 0;
                    const percent =
                        reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
                    const isSelected = selectedRatings.includes(star);
                    return (
                        <button
                            key={star}
                            type="button"
                            onClick={() => onToggleRating(star)}
                            className={cn(
                                "w-full flex items-center gap-2.5 rounded-lg px-2 py-1 text-xs transition-colors",
                                isSelected
                                    ? "bg-primary/15 text-foreground font-medium"
                                    : "hover:bg-muted text-muted-foreground"
                            )}
                            aria-pressed={isSelected}
                        >
                            <span className="flex w-8 shrink-0 items-center gap-1 font-medium text-foreground tabular-nums">
                                {star}
                                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            </span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-border/60">
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-all duration-300",
                                        isSelected ? "bg-primary" : "bg-yellow-400"
                                    )}
                                    style={{ width: `${percent}%` }}
                                />
                            </div>
                            <span className="w-8 shrink-0 text-right tabular-nums">
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
