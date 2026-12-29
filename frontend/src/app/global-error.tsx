"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <html lang="id">
            <body className="min-h-screen bg-background text-foreground flex items-center justify-center p-6 font-sans antialiased">
                <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center shadow-sm space-y-5">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                        <AlertTriangle className="h-7 w-7" aria-hidden="true" />
                    </div>
                    <div className="space-y-2">
                        <h1 className="text-xl font-bold tracking-tight">
                            Aplikasi Mengalami Kendala
                        </h1>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            Maaf, terjadi gangguan pada sistem tampilan. Klik
                            tombol di bawah untuk memuat ulang aplikasi.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
                    >
                        <RotateCcw className="h-4 w-4" />
                        Muat Ulang Aplikasi
                    </button>
                </div>
            </body>
        </html>
    );
}
