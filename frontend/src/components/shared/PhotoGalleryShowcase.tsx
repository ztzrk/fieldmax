"use client";

import { ReactNode, useState } from "react";
import Image from "next/image";
import {
    ChevronLeft,
    ChevronRight,
    Expand,
    Images,
    Trophy,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from "@/components/ui/dialog";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";
import { cn } from "@/lib/utils";

export interface GalleryPhoto {
    id?: string;
    url: string;
}

interface PhotoGalleryShowcaseProps {
    photos: GalleryPhoto[];
    title: string;
    subtitle?: string;
    emptyIcon?: ReactNode;
}

/**
 * PhotoGalleryShowcase Component
 *
 * Interactive multi-photo carousel for Venue and Field public detail pages,
 * complete with slide controls, thumbnail strip navigation, and fullscreen lightbox.
 */
export function PhotoGalleryShowcase({
    photos,
    title,
    subtitle,
    emptyIcon,
}: PhotoGalleryShowcaseProps) {
    const [failedIndexes, setFailedIndexes] = useState<Set<number>>(new Set());
    const [activeIndex, setActiveIndex] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);

    const hasPhotos = photos.length > 0;
    const safeIndex = hasPhotos ? activeIndex % photos.length : 0;
    const placeholder = emptyIcon ?? (
        <Trophy className="h-20 w-20 text-muted-foreground/25" />
    );

    const markFailed = (idx: number) => {
        setFailedIndexes((prev) => {
            if (prev.has(idx)) return prev;
            const next = new Set(prev);
            next.add(idx);
            return next;
        });
    };

    const openLightboxAt = (idx: number) => {
        setActiveIndex(idx);
        setLightboxOpen(true);
    };

    const goPrev = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (photos.length <= 1) return;
        setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
    };

    const goNext = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (photos.length <= 1) return;
        setActiveIndex((prev) => (prev + 1) % photos.length);
    };

    if (!hasPhotos) {
        return (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border bg-muted">
                <ImagePlaceholder
                    variant="pattern"
                    icon={placeholder}
                    className="h-full w-full"
                />
            </div>
        );
    }

    return (
        <>
            <div className="space-y-3">
                {/* Main Interactive Carousel Stage */}
                <div className="group relative overflow-hidden rounded-2xl border border-border bg-muted shadow-sm">
                    <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openLightboxAt(safeIndex)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                openLightboxAt(safeIndex);
                            } else if (e.key === "ArrowLeft") {
                                e.preventDefault();
                                goPrev();
                            } else if (e.key === "ArrowRight") {
                                e.preventDefault();
                                goNext();
                            }
                        }}
                        aria-label={`Lihat foto ${title} ukuran penuh`}
                        className="relative aspect-[16/10] sm:aspect-[16/9] w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {failedIndexes.has(safeIndex) ? (
                            <ImagePlaceholder
                                variant="pattern"
                                icon={placeholder}
                                className="h-full w-full"
                            />
                        ) : (
                            <Image
                                key={`${photos[safeIndex].url}-${safeIndex}`}
                                src={photos[safeIndex].url}
                                alt={
                                    subtitle
                                        ? `${title} (${subtitle}) - foto ${safeIndex + 1}`
                                        : `${title} - foto ${safeIndex + 1}`
                                }
                                fill
                                priority={safeIndex === 0}
                                sizes="(max-width: 1024px) 100vw, 880px"
                                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                                onError={() => markFailed(safeIndex)}
                            />
                        )}

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

                        {photos.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={goPrev}
                                    aria-label="Foto sebelumnya"
                                    className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md backdrop-blur-sm transition hover:bg-background"
                                >
                                    <ChevronLeft className="h-5 w-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={goNext}
                                    aria-label="Foto berikutnya"
                                    className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md backdrop-blur-sm transition hover:bg-background"
                                >
                                    <ChevronRight className="h-5 w-5" />
                                </button>
                            </>
                        )}

                        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm tabular-nums">
                                <Images className="h-3.5 w-3.5" />
                                {safeIndex + 1} / {photos.length}
                            </span>

                            {photos.length > 1 && (
                                <div className="hidden sm:flex items-center gap-1.5">
                                    {photos.map((_, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setActiveIndex(idx);
                                            }}
                                            aria-label={`Pilih foto ${idx + 1}`}
                                            className={cn(
                                                "h-2 rounded-full transition-all",
                                                idx === safeIndex
                                                    ? "w-6 bg-white"
                                                    : "w-2 bg-white/55 hover:bg-white/85"
                                            )}
                                        />
                                    ))}
                                </div>
                            )}

                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    openLightboxAt(safeIndex);
                                }}
                                className="h-8 gap-1.5 rounded-full bg-background/90 px-3 text-xs font-semibold backdrop-blur-sm hover:bg-background"
                            >
                                <Expand className="h-3.5 w-3.5 text-primary" />
                                Perbesar
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Interactive Thumbnail Carousel Strip */}
                {photos.length > 1 && (
                    <div className="flex gap-2.5 overflow-x-auto pb-1 custom-scrollbar">
                        {photos.map((photo, idx) => (
                            <button
                                key={photo.id || `${photo.url}-${idx}`}
                                type="button"
                                onClick={() => setActiveIndex(idx)}
                                aria-label={`Tampilkan foto ${idx + 1}`}
                                className={cn(
                                    "relative h-16 w-24 sm:h-20 sm:w-28 shrink-0 overflow-hidden rounded-xl border-2 bg-muted transition-all",
                                    idx === safeIndex
                                        ? "border-primary ring-2 ring-primary/25 opacity-100"
                                        : "border-transparent opacity-65 hover:opacity-100"
                                )}
                            >
                                {failedIndexes.has(idx) ? (
                                    <ImagePlaceholder
                                        variant="pattern"
                                        icon={placeholder}
                                        className="h-full w-full"
                                    />
                                ) : (
                                    <Image
                                        src={photo.url}
                                        alt={`${title} thumbnail ${idx + 1}`}
                                        fill
                                        sizes="112px"
                                        className="object-cover"
                                        onError={() => markFailed(idx)}
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Lightbox Viewer Dialog */}
            <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
                <DialogContent
                    showCloseButton={false}
                    className="sm:max-w-4xl border-border/80 bg-background/95 p-3 sm:p-4 backdrop-blur-xl"
                >
                    <DialogTitle className="sr-only">
                        Galeri Foto {title}
                    </DialogTitle>
                    <div className="flex items-center justify-between gap-3 px-1 pb-2">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                                {title}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Foto {safeIndex + 1} dari {photos.length}
                            </p>
                        </div>
                        <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            onClick={() => setLightboxOpen(false)}
                            aria-label="Tutup galeri"
                            className="h-8 w-8 rounded-full"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>

                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted">
                        {failedIndexes.has(safeIndex) ? (
                            <ImagePlaceholder
                                variant="pattern"
                                icon={placeholder}
                                className="h-full w-full"
                            />
                        ) : (
                            <Image
                                src={photos[safeIndex].url}
                                alt={`${title} - foto ${safeIndex + 1}`}
                                fill
                                sizes="(max-width: 1024px) 95vw, 900px"
                                className="object-contain bg-black/90"
                                onError={() => markFailed(safeIndex)}
                            />
                        )}

                        {photos.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={goPrev}
                                    aria-label="Foto sebelumnya"
                                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md backdrop-blur-sm transition hover:bg-background"
                                >
                                    <ChevronLeft className="h-5 w-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={goNext}
                                    aria-label="Foto berikutnya"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-background/85 text-foreground shadow-md backdrop-blur-sm transition hover:bg-background"
                                >
                                    <ChevronRight className="h-5 w-5" />
                                </button>
                            </>
                        )}
                    </div>

                    {photos.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pt-1 pb-1 custom-scrollbar">
                            {photos.map((photo, idx) => (
                                <button
                                    key={photo.id || idx}
                                    type="button"
                                    onClick={() => setActiveIndex(idx)}
                                    className={cn(
                                        "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition",
                                        idx === safeIndex
                                            ? "border-primary ring-2 ring-primary/25"
                                            : "border-transparent opacity-60 hover:opacity-100"
                                    )}
                                    aria-label={`Pilih foto ${idx + 1}`}
                                >
                                    <Image
                                        src={photo.url}
                                        alt=""
                                        fill
                                        sizes="80px"
                                        className="object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
