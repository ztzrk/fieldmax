import { cn } from "@/lib/utils";
import { ImageIcon } from "lucide-react";
import React from "react";

interface ImagePlaceholderProps extends React.HTMLAttributes<HTMLDivElement> {
    icon?: React.ReactNode;
    text?: string;
    variant?: "simple" | "pattern" | "gradient";
}

/**
 * ImagePlaceholder Component
 *
 * Refined placeholder surface rendered when images are absent or fail to load.
 * Uses DESIGN.md semantic surface tokens so fallback cards remain cohesive in
 * both light and dark modes.
 */
export function ImagePlaceholder({
    className,
    icon,
    text,
    variant = "simple",
    children,
    ...props
}: ImagePlaceholderProps) {
    const Icon = icon || (
        <ImageIcon className="h-5 w-5 text-muted-foreground/75" />
    );

    return (
        <div
            className={cn(
                "flex flex-col items-center justify-center w-full h-full overflow-hidden relative select-none",
                {
                    "bg-muted/70": variant === "simple",
                    "bg-muted/55 bg-[radial-gradient(color-mix(in_oklch,var(--border)_75%,transparent)_1px,transparent_1px)] [background-size:16px_16px]":
                        variant === "pattern",
                    "bg-gradient-to-br from-muted via-muted/60 to-muted/80":
                        variant === "gradient",
                },
                className
            )}
            {...props}
        >
            {variant === "pattern" && (
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/[0.06] via-transparent to-transparent pointer-events-none" />
            )}

            <div className="z-10 flex flex-col items-center gap-2 px-4 py-3 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border/70 bg-background/85 text-muted-foreground shadow-2xs backdrop-blur-xs">
                    {Icon}
                </div>
                {text && (
                    <span className="text-xs font-medium text-muted-foreground">
                        {text}
                    </span>
                )}
                {children}
            </div>
        </div>
    );
}
