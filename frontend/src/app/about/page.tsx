"use client";

import Link from "next/link";
import { ArrowRight, Heart, ShieldCheck, Target, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGetHomeData } from "@/hooks/useHome";

const CORE_VALUES = [
    {
        icon: Users,
        title: "Utamakan Komunitas",
        desc: "Olahraga menyatukan banyak orang. Platform kami dirancang untuk mempermudah jadwal main rutin bersama rekan dan komunitas.",
        toneClass: "bg-status-info/10 text-status-info",
    },
    {
        icon: Target,
        title: "Transparansi & Keandalan",
        desc: "Setiap tempat olahraga melalui verifikasi admin, menampilkan jadwal kosong secara langsung, serta tarif sesi tanpa biaya tersembunyi.",
        toneClass: "bg-primary/10 text-primary",
    },
    {
        icon: Heart,
        title: "Semangat Olahraga",
        desc: "Dibangun dari kebutuhan nyata pemain dan pengelola lapangan di Indonesia agar fokus utama tetap pada kualitas permainan.",
        toneClass: "bg-status-success/10 text-status-success",
    },
];

export default function AboutPage() {
    const { data: homeData } = useGetHomeData();
    const stats = homeData?.statistics;

    return (
        <div className="flex flex-col min-h-screen bg-background">
            {/* Hero Section (Calibrated Marketing Orange per DESIGN.md v2.0) */}
            <section className="relative w-full py-16 md:py-24 lg:py-28 overflow-hidden bg-gradient-to-br from-orange-700 via-orange-600 to-amber-700 text-white">
                <div className="mx-auto max-w-[1400px] px-4 md:px-6 text-center">
                    <div className="max-w-3xl mx-auto space-y-5">
                        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl md:text-6xl leading-[1.1]">
                            Maksimalkan{" "}
                            <span className="text-amber-100">
                                Permainan Anda
                            </span>
                        </h1>
                        <p className="mx-auto max-w-[62ch] text-white/90 text-base md:text-xl leading-relaxed">
                            FieldMax mempermudah akses olahraga dengan
                            menghubungkan pemain dan pengelola tempat olahraga
                            terverifikasi dalam satu platform pemesanan yang
                            transparan.
                        </p>
                    </div>
                </div>
            </section>

            {/* Mission & Live Platform Footprint */}
            <section className="w-full py-16 md:py-24 bg-background">
                <div className="mx-auto max-w-[1400px] px-4 md:px-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        <div className="lg:col-span-7 space-y-5">
                            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                                Menjembatani Pemain dengan Lapangan Terbaik
                            </h2>
                            <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-[65ch]">
                                FieldMax lahir dari keresahan sederhana: mencari
                                tempat bermain yang berkualitas seharusnya tidak
                                merepotkan. Baik untuk latihan rutin akhir pekan
                                maupun pertandingan kompetitif, pengalaman
                                bermain terbaik berawal dari jadwal dan lapangan
                                yang jelas.
                            </p>
                            <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-[65ch]">
                                Kami membantu pemain memeriksa ketersediaan slot
                                dan tarif per jam secara langsung, sekaligus
                                membekali mitra pengelola dengan dashboard
                                operasional, check-in QR, dan pelacakan
                                pendapatan yang rapi.
                            </p>
                        </div>

                        <div className="lg:col-span-5">
                            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-sm">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <ShieldCheck className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-base text-foreground">
                                            Ekosistem Aktif FieldMax
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Data langsung dari platform saat ini
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border/70">
                                    <div>
                                        <p className="text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                                            {stats
                                                ? stats.venueCount.toLocaleString(
                                                      "id-ID"
                                                  )
                                                : "—"}
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Tempat Olahraga
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                                            {stats
                                                ? stats.fieldCount.toLocaleString(
                                                      "id-ID"
                                                  )
                                                : "—"}
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Lapangan Aktif
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                                            {stats
                                                ? stats.playerCount.toLocaleString(
                                                      "id-ID"
                                                  )
                                                : "—"}
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Pemain Terdaftar
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Core Values */}
            <section className="w-full py-16 md:py-20 bg-muted/30 border-y border-border/60">
                <div className="mx-auto max-w-[1400px] px-4 md:px-6">
                    <div className="max-w-2xl mb-12 space-y-2">
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                            Nilai Utama Kami
                        </h2>
                        <p className="text-muted-foreground text-base">
                            Prinsip yang menuntun setiap fitur yang kami bangun
                            untuk pemain dan mitra pengelola.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {CORE_VALUES.map((value) => (
                            <div
                                key={value.title}
                                className="rounded-2xl border border-border/70 bg-card p-6 space-y-4"
                            >
                                <div
                                    className={`h-11 w-11 rounded-xl flex items-center justify-center ${value.toneClass}`}
                                >
                                    <value.icon className="h-5 w-5" />
                                </div>
                                <h3 className="text-lg font-semibold text-foreground">
                                    {value.title}
                                </h3>
                                <p className="text-sm text-muted-foreground leading-relaxed">
                                    {value.desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="w-full py-16 md:py-24 bg-background">
                <div className="mx-auto max-w-[1400px] px-4 md:px-6 text-center">
                    <div className="max-w-2xl mx-auto space-y-6">
                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                            Siap memulai permainan?
                        </h2>
                        <p className="text-base md:text-lg text-muted-foreground">
                            Baik Anda ingin menyewa lapangan maupun mengelola
                            tempat olahraga, FieldMax siap membantu Anda.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                            <Button
                                size="lg"
                                asChild
                                className="gap-2 h-11 px-7 rounded-xl"
                            >
                                <Link href="/fields">
                                    Cari Lapangan
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </Button>
                            <Button
                                size="lg"
                                variant="outline"
                                asChild
                                className="h-11 px-7 rounded-xl"
                            >
                                <Link href="/reports">Hubungi Kami</Link>
                            </Button>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
