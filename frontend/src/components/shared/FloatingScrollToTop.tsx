"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FloatingScrollToTopProps {
    /** Scroll distance in pixels before the button becomes visible. */
    threshold?: number;
    className?: string;
}

/**
 * FloatingScrollToTop Component
 *
 * Floating back-to-top button stacked above the global ModeToggle
 * once the user scrolls past `threshold` pixels.
 */
export function FloatingScrollToTop({
    threshold = 400,
    className,
}: FloatingScrollToTopProps) {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const updateVisibility = () => {
            setVisible(window.scrollY > threshold);
        };

        updateVisibility();
        window.addEventListener("scroll", updateVisibility, { passive: true });
        return () => window.removeEventListener("scroll", updateVisibility);
    }, [threshold]);

    const handleScrollToTop = () => {
        const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        window.scrollTo({
            top: 0,
            left: 0,
            behavior: prefersReducedMotion ? "auto" : "smooth",
        });
    };

    return (
        <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleScrollToTop}
            aria-label="Kembali ke atas"
            title="Kembali ke atas"
            aria-hidden={!visible}
            tabIndex={visible ? 0 : -1}
            className={cn(
                "fixed bottom-[4.5rem] right-4 z-50 h-11 w-11 rounded-full shadow-lg bg-background/95 backdrop-blur-sm border-border hover:border-primary/60 hover:bg-accent transition-all duration-200 motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                visible
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-2 pointer-events-none",
                className
            )}
        >
            <ArrowUp className="h-5 w-5 text-primary" />
            <span className="sr-only">Kembali ke atas</span>
        </Button>
    );
}
