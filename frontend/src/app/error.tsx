"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        // Keep diagnostic trace in browser dev tools without exposing raw stack to UI
        console.error(error);
    }, [error]);

    return (
        <div className="flex min-h-[65vh] w-full flex-col items-center justify-center px-4 py-16 text-center bg-background">
            <div className="max-w-md space-y-5">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                    <AlertTriangle className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Terjadi Kesalahan Tak Terduga
                    </h1>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        Halaman ini mengalami kendala saat dimuat. Silakan coba
                        muat ulang bagian ini atau kembali ke beranda.
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <Button
                        type="button"
                        onClick={reset}
                        className="w-full sm:w-auto gap-2 rounded-xl"
                    >
                        <RotateCcw className="h-4 w-4" />
                        Coba Lagi
                    </Button>
                    <Button
                        variant="outline"
                        asChild
                        className="w-full sm:w-auto rounded-xl"
                    >
                        <Link href="/">Kembali ke Beranda</Link>
                    </Button>
                </div>
            </div>
        </div>
    );
}
