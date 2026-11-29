"use client";

import { useState } from "react";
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

interface GalleryPhoto {
    id?: string;
    url: string;
}

interface FieldGalleryProps {
    photos: GalleryPhoto[];
    fieldName: string;
    sportTypeName: string;
}

/**
 * FieldGallery Component
 *
 * Editorial photo showcase with bento multi-photo layout on desktop,
 * responsive mobile slide controls, and an accessible lightbox viewer.
 */
export function FieldGallery({
    photos,
    fieldName,
    sportTypeName,
}: FieldGalleryProps) {
    const [failedIndexes, setFailedIndexes] = useState<Set<number>>(new Set());
    const [activeIndex, setActiveIndex] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);

    const hasPhotos = photos.length > 0;
    const secondaryPhotos = photos.slice(1, 3);
    const remainingCount = Math.max(0, photos.length - 3);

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

    const goPrev = () => {
        setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
    };

    const goNext = () => {
        setActiveIndex((prev) => (prev + 1) % photos.length);
    };

    if (!hasPhotos) {
        return (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border bg-muted">
                <ImagePlaceholder
                    variant="pattern"
                    icon={<Trophy className="h-20 w-20 text-muted-foreground/25" />}
                    className="h-full w-full"
                />
            </div>
        );
    }

    return (
        <>
            {/* Mobile / Tablet Single Carousel */}
            <div className="relative md:hidden overflow-hidden rounded-2xl border border-border bg-muted">
                <div className="relative aspect-[16/10] w-full">
                    {failedIndexes.has(activeIndex) ? (
                        <ImagePlaceholder
                            variant="pattern"
                            icon={
                                <Trophy className="h-16 w-16 text-muted-foreground/25" />
                            }
                            className="h-full w-full"
                        />
                    ) : (
                        <Image
                            src={photos[activeIndex].url}
                            alt={`${fieldName} - foto ${activeIndex + 1}`}
                            fill
                            priority
                            sizes="100vw"
                            className="object-cover"
                            onError={() => markFailed(activeIndex)}
                        />
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent" />

                    {photos.length > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={goPrev}
                                aria-label="Foto sebelumnya"
                                className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-background/85 text-foreground backdrop-blur-sm transition hover:bg-background"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={goNext}
                                aria-label="Foto berikutnya"
                                className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-background/85 text-foreground backdrop-blur-sm transition hover:bg-background"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </>
                    )}

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm tabular-nums">
                            {activeIndex + 1} / {photos.length}
                        </span>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => openLightboxAt(activeIndex)}
                            className="h-8 gap-1.5 rounded-full bg-background/90 text-xs font-medium backdrop-blur-sm hover:bg-background"
                        >
                            <Expand className="h-3.5 w-3.5" />
                            Perbesar
                        </Button>
                    </div>
                </div>
            </div>

            {/* Desktop Showcase */}
            <div className="hidden md:block">
                {photos.length === 1 ? (
                    <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openLightboxAt(0)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                openLightboxAt(0);
                            }
                        }}
                        aria-label={`Lihat foto ${fieldName} ukuran penuh`}
                        className="group relative aspect-[16/9] w-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {failedIndexes.has(0) ? (
                            <ImagePlaceholder
                                variant="pattern"
                                icon={
                                    <Trophy className="h-24 w-24 text-muted-foreground/25" />
                                }
                                className="h-full w-full"
                            />
                        ) : (
                            <Image
                                src={photos[0].url}
                                alt={`${fieldName} (${sportTypeName})`}
                                fill
                                priority
                                sizes="(max-width: 1280px) 66vw, 880px"
                                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                                onError={() => markFailed(0)}
                            />
                        )}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />
                        <div className="absolute bottom-4 right-4">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur-md transition group-hover:bg-background">
                                <Expand className="h-3.5 w-3.5 text-primary" />
                                Lihat Foto Penuh
                            </span>
                        </div>
                    </div>
                ) : (
                    <div
                        className={cn(
                            "grid gap-2.5 overflow-hidden rounded-2xl border border-border bg-muted/30",
                            photos.length === 2
                                ? "grid-cols-12 h-[380px] xl:h-[420px]"
                                : "grid-cols-12 grid-rows-2 h-[380px] xl:h-[430px]"
                        )}
                    >
                        {/* Primary Large Photo */}
                        <button
                            type="button"
                            onClick={() => openLightboxAt(0)}
                            className={cn(
                                "group relative h-full w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                photos.length === 2
                                    ? "col-span-7"
                                    : "col-span-8 row-span-2"
                            )}
                            aria-label={`Lihat foto utama ${fieldName}`}
                        >
                            {failedIndexes.has(0) ? (
                                <ImagePlaceholder
                                    variant="pattern"
                                    icon={
                                        <Trophy className="h-20 w-20 text-muted-foreground/25" />
                                    }
                                    className="h-full w-full"
                                />
                            ) : (
                                <Image
                                    src={photos[0].url}
                                    alt={`${fieldName} - foto utama`}
                                    fill
                                    priority
                                    sizes="(max-width: 1280px) 50vw, 620px"
                                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                                    onError={() => markFailed(0)}
                                />
                            )}
                            <div className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
                        </button>

                        {/* Secondary Stacked Thumbnails */}
                        {secondaryPhotos.map((photo, offset) => {
                            const idx = offset + 1;
                            const isLastVisible =
                                idx === secondaryPhotos.length;
                            return (
                                <button
                                    key={photo.id || idx}
                                    type="button"
                                    onClick={() => openLightboxAt(idx)}
                                    className={cn(
                                        "group relative h-full w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                        photos.length === 2
                                            ? "col-span-5"
                                            : "col-span-4 row-span-1"
                                    )}
                                    aria-label={`Lihat foto ${idx + 1} dari ${photos.length}`}
                                >
                                    {failedIndexes.has(idx) ? (
                                        <ImagePlaceholder
                                            variant="pattern"
                                            icon={
                                                <Trophy className="h-10 w-10 text-muted-foreground/25" />
                                            }
                                            className="h-full w-full"
                                        />
                                    ) : (
                                        <Image
                                            src={photo.url}
                                            alt={`${fieldName} - foto ${idx + 1}`}
                                            fill
                                            sizes="(max-width: 1280px) 25vw, 300px"
                                            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                                            onError={() => markFailed(idx)}
                                        />
                                    )}
                                    <div className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/15" />

                                    {isLastVisible && (
                                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur-md transition group-hover:bg-background tabular-nums">
                                            <Images className="h-3.5 w-3.5 text-primary" />
                                            {remainingCount > 0
                                                ? `+${remainingCount} Foto Lainnya`
                                                : `Semua Foto (${photos.length})`}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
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
                        Galeri Foto {fieldName}
                    </DialogTitle>
                    <div className="flex items-center justify-between gap-3 px-1 pb-2">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                                {fieldName}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Foto {activeIndex + 1} dari {photos.length}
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
                        {failedIndexes.has(activeIndex) ? (
                            <ImagePlaceholder
                                variant="pattern"
                                icon={
                                    <Trophy className="h-20 w-20 text-muted-foreground/25" />
                                }
                                className="h-full w-full"
                            />
                        ) : (
                            <Image
                                src={photos[activeIndex].url}
                                alt={`${fieldName} - foto ${activeIndex + 1}`}
                                fill
                                sizes="(max-width: 1024px) 95vw, 900px"
                                className="object-contain bg-black/90"
                                onError={() => markFailed(activeIndex)}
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
                                        idx === activeIndex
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
