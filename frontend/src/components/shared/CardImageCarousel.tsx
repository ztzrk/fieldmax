"use client";

import { ReactNode, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";
import { cn } from "@/lib/utils";

interface CardImageCarouselProps {
    photos?: Array<{ url: string; id?: string }>;
    alt: string;
    priority?: boolean;
    placeholderIcon: ReactNode;
    sizes?: string;
    className?: string;
}

/**
 * Compact interactive image carousel for VenueCard and FieldCard.
 * Prevents click propagation on navigation controls so sliding does not
 * trigger the enclosing card Link.
 */
export function CardImageCarousel({
    photos = [],
    alt,
    priority = false,
    placeholderIcon,
    sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw",
    className,
}: CardImageCarouselProps) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [failedIndexes, setFailedIndexes] = useState<Set<number>>(new Set());

    const total = photos.length;
    const safeIndex = total > 0 ? activeIndex % total : 0;
    const currentPhoto = total > 0 ? photos[safeIndex] : null;

    const markFailed = (idx: number) => {
        setFailedIndexes((prev) => {
            if (prev.has(idx)) return prev;
            const next = new Set(prev);
            next.add(idx);
            return next;
        });
    };

    const handlePrev = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (total <= 1) return;
        setActiveIndex((prev) => (prev - 1 + total) % total);
    };

    const handleNext = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (total <= 1) return;
        setActiveIndex((prev) => (prev + 1) % total);
    };

    const handleDotClick = (e: React.MouseEvent, idx: number) => {
        e.preventDefault();
        e.stopPropagation();
        setActiveIndex(idx);
    };

    return (
        <div
            className={cn(
                "aspect-[4/3] w-full bg-muted relative overflow-hidden",
                className
            )}
        >
            {currentPhoto?.url && !failedIndexes.has(safeIndex) ? (
                <Image
                    key={`${currentPhoto.url}-${safeIndex}`}
                    src={currentPhoto.url}
                    alt={`${alt}${total > 1 ? ` - foto ${safeIndex + 1}` : ""}`}
                    fill
                    priority={priority && safeIndex === 0}
                    sizes={sizes}
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={() => markFailed(safeIndex)}
                />
            ) : (
                <ImagePlaceholder
                    variant="pattern"
                    icon={placeholderIcon}
                    text={
                        total > 0 && failedIndexes.has(safeIndex)
                            ? "Foto tidak dapat dimuat"
                            : "Foto belum tersedia"
                    }
                />
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 via-black/15 to-transparent" />

            {total > 1 && (
                <>
                    <button
                        type="button"
                        onClick={handlePrev}
                        aria-label="Foto sebelumnya"
                        className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-background/85 text-foreground shadow-sm backdrop-blur-sm transition-all hover:bg-background md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleNext}
                        aria-label="Foto berikutnya"
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-background/85 text-foreground shadow-sm backdrop-blur-sm transition-all hover:bg-background md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>

                    <div className="absolute bottom-2.5 inset-x-0 z-20 flex items-center justify-center gap-1.5 px-3">
                        {photos.slice(0, 6).map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={(e) => handleDotClick(e, idx)}
                                aria-label={`Lihat foto ${idx + 1}`}
                                className={cn(
                                    "h-1.5 rounded-full transition-all",
                                    idx === safeIndex
                                        ? "w-4 bg-white shadow-xs"
                                        : "w-1.5 bg-white/55 hover:bg-white/85"
                                )}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
