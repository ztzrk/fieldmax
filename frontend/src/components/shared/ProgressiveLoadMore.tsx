"use client";

import { useEffect, useRef } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FloatingScrollToTop } from "@/components/shared/FloatingScrollToTop";

interface ProgressiveLoadMoreProps {
    loadedCount: number;
    totalCount: number;
    loadedPages: number;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    onLoadMore: () => void;
    itemLabel: string;
    batchSize?: number;
    maxAutoLoads?: number;
    showScrollToTop?: boolean;
}

/**
 * ProgressiveLoadMore Component
 *
 * Hybrid progressive-loading footer for catalog grids: automatically loads
 * up to `maxAutoLoads` subsequent pages on scroll via IntersectionObserver,
 * then pauses with a progress summary and explicit "Load More" button so
 * the site footer remains reachable.
 */
export function ProgressiveLoadMore({
    loadedCount,
    totalCount,
    loadedPages,
    hasNextPage,
    isFetchingNextPage,
    onLoadMore,
    itemLabel,
    batchSize = 12,
    maxAutoLoads = 2,
    showScrollToTop = true,
}: ProgressiveLoadMoreProps) {
    const sentinelRef = useRef<HTMLDivElement>(null);
    const shouldAutoLoad = loadedPages - 1 < maxAutoLoads;

    useEffect(() => {
        if (!hasNextPage || isFetchingNextPage || !shouldAutoLoad) {
            return;
        }
        const el = sentinelRef.current;
        if (!el) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    onLoadMore();
                }
            },
            { rootMargin: "240px 0px" }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, shouldAutoLoad, onLoadMore]);

    if (loadedCount === 0) return null;

    const effectiveTotal = Math.max(totalCount, loadedCount);
    const progressPercent =
        effectiveTotal > 0
            ? Math.min(100, Math.round((loadedCount / effectiveTotal) * 100))
            : 100;
    const remainingCount = Math.max(0, effectiveTotal - loadedCount);
    const nextBatchCount = Math.min(batchSize, remainingCount);

    return (
        <div className="pt-8 pb-2 flex flex-col items-center gap-4">
            <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />

            <div className="w-full max-w-xs space-y-2 text-center">
                <p className="text-xs text-muted-foreground tabular-nums">
                    Menampilkan{" "}
                    <span className="font-semibold text-foreground">
                        {loadedCount.toLocaleString("id-ID")}
                    </span>{" "}
                    dari{" "}
                    <span className="font-semibold text-foreground">
                        {effectiveTotal.toLocaleString("id-ID")}
                    </span>{" "}
                    {itemLabel}
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>
            </div>

            {hasNextPage ? (
                <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={isFetchingNextPage}
                    onClick={onLoadMore}
                    className="h-11 rounded-xl px-6 gap-2 font-medium"
                >
                    {isFetchingNextPage ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            <span>Memuat {itemLabel}...</span>
                        </>
                    ) : (
                        <>
                            <span>
                                Muat{" "}
                                {nextBatchCount > 0 ? `${nextBatchCount} ` : ""}
                                {itemLabel} lainnya
                            </span>
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        </>
                    )}
                </Button>
            ) : (
                loadedCount > batchSize && (
                    <p className="text-xs text-muted-foreground">
                        Seluruh {itemLabel} telah ditampilkan.
                    </p>
                )
            )}
            {showScrollToTop && <FloatingScrollToTop />}
        </div>
    );
}
