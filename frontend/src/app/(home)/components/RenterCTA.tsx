"use client";

import Link from "next/link";
import { CalendarDays, ReceiptText, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";

const PARTNER_CAPABILITIES = [
    {
        icon: CalendarDays,
        title: "Jadwal per Lapangan & Blokir Maintenance",
        desc: "Sesuaikan jam buka khusus tiap lapangan atau tutup slot sementara saat perbaikan.",
    },
    {
        icon: Tag,
        title: "Aturan Tarif Sesi & Jam Malam",
        desc: "Atur harga berbeda untuk hari kerja, jam malam, maupun akhir pekan dalam satu tempat.",
    },
    {
        icon: ReceiptText,
        title: "Pencatatan Check-In & Pembatalan",
        desc: "Pantau kedatangan pemain, pengajuan pindah jadwal, serta status refund secara terstruktur.",
    },
];

/**
 * RenterCTA Component
 *
 * Two-column call-to-action card for venue owners to partner with FieldMax.
 */
export function RenterCTA() {
    return (
        <section className="w-full py-12 md:py-16 bg-muted/30 border-t border-border/50">
            <div className="mx-auto w-full max-w-[1400px] px-4 md:px-6">
                <div className="rounded-2xl border border-border bg-card p-6 sm:p-10 lg:p-12 shadow-sm">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                        <div className="lg:col-span-6 space-y-5">
                            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                                Kelola Tempat Olahraga Anda di FieldMax
                            </h2>
                            <p className="text-muted-foreground text-sm sm:text-base leading-relaxed max-w-[54ch]">
                                Daftarkan venue dan lapangan Anda agar pemain
                                dapat melihat jadwal kosong serta tarif sesi
                                secara langsung, sementara operasional tetap
                                terpantau rapi dari satu dashboard mitra.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-3 pt-1">
                                <Button
                                    size="lg"
                                    asChild
                                    className="rounded-xl px-6 font-semibold"
                                >
                                    <Link href="/register/renter">
                                        Daftar Sebagai Mitra
                                    </Link>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="lg"
                                    asChild
                                    className="rounded-xl px-6 font-medium"
                                >
                                    <Link href="/about">
                                        Pelajari Selengkapnya
                                    </Link>
                                </Button>
                            </div>
                        </div>

                        <div className="lg:col-span-6 space-y-3">
                            {PARTNER_CAPABILITIES.map((item) => (
                                <div
                                    key={item.title}
                                    className="flex items-start gap-3.5 rounded-xl border border-border/70 bg-background/60 p-4"
                                >
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <item.icon className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5 min-w-0">
                                        <h3 className="text-sm font-semibold text-foreground">
                                            {item.title}
                                        </h3>
                                        <p className="text-xs text-muted-foreground leading-relaxed">
                                            {item.desc}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
