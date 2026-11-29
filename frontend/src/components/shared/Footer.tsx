"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";

const AUTH_HIDDEN_PREFIXES = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
];

/**
 * Footer Component
 *
 * Theme-aware site footer aligned with the 1400px page grid.
 * Automatically hidden on admin/renter dashboards and authentication flows.
 */
export function Footer() {
    const pathname = usePathname();

    const isDashboardRoute =
        pathname === "/admin" ||
        pathname?.startsWith("/admin/") ||
        pathname === "/renter" ||
        pathname?.startsWith("/renter/");
    const isAuthRoute = AUTH_HIDDEN_PREFIXES.some((prefix) =>
        pathname?.startsWith(prefix)
    );

    if (isDashboardRoute || isAuthRoute) {
        return null;
    }

    return (
        <footer className="w-full border-t border-border bg-card text-card-foreground">
            <div className="mx-auto w-full max-w-[1400px] px-4 md:px-6 py-10 md:py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                    {/* Brand Column */}
                    <div className="lg:col-span-4 space-y-3">
                        <Link
                            href="/"
                            className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                        >
                            <div className="relative h-10 w-32">
                                <Image
                                    src="/logo.svg"
                                    alt="FieldMax Logo"
                                    fill
                                    loading="eager"
                                    className="object-contain object-left"
                                />
                            </div>
                        </Link>
                        <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
                            Platform pemesanan lapangan olahraga dengan informasi
                            jadwal kosong, tarif per sesi, dan lokasi venue yang
                            transparan.
                        </p>
                    </div>

                    {/* Links Columns (2-column side-by-side even on mobile) */}
                    <div className="lg:col-span-5 grid grid-cols-2 gap-8">
                        <div className="space-y-3">
                            <h3 className="text-sm font-semibold text-foreground">
                                Jelajahi
                            </h3>
                            <ul className="space-y-2.5 text-sm text-muted-foreground">
                                <li>
                                    <Link
                                        href="/"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Beranda
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/fields"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Cari Lapangan
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/venues"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Tempat Olahraga
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/renters"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Mitra Pengelola
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/pricing"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Biaya &amp; Layanan
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-sm font-semibold text-foreground">
                                Bantuan &amp; Informasi
                            </h3>
                            <ul className="space-y-2.5 text-sm text-muted-foreground">
                                <li>
                                    <Link
                                        href="/about"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Tentang Kami
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/faq"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Tanya Jawab (FAQ)
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/reports"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Laporkan Kendala
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/terms"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Syarat &amp; Ketentuan
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/privacy"
                                        className="hover:text-primary transition-colors"
                                    >
                                        Kebijakan Privasi
                                    </Link>
                                </li>
                            </ul>
                        </div>
                    </div>

                    {/* Contact & Partner Column */}
                    <div className="lg:col-span-3 space-y-3">
                        <h3 className="text-sm font-semibold text-foreground">
                            Hubungi Kami
                        </h3>
                        <ul className="space-y-2.5 text-sm text-muted-foreground">
                            <li>
                                <a
                                    href="mailto:fieldmax.ofc@gmail.com"
                                    className="inline-flex items-center gap-2 hover:text-primary transition-colors"
                                >
                                    <Mail className="h-4 w-4 text-primary shrink-0" />
                                    <span>fieldmax.ofc@gmail.com</span>
                                </a>
                            </li>
                            <li className="inline-flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-primary shrink-0" />
                                <span>Makassar, Indonesia</span>
                            </li>
                            <li className="pt-1">
                                <Link
                                    href="/register/renter"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline underline-offset-4"
                                >
                                    Daftarkan Tempat Olahraga
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Bottom Legal Strip (right-padded to clear fixed theme toggle) */}
                <div className="mt-10 pt-6 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground pr-14">
                    <p>
                        &copy; {new Date().getFullYear()} FieldMax. Seluruh hak
                        cipta dilindungi.
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                        <Link
                            href="/terms"
                            className="hover:text-foreground transition-colors"
                        >
                            Ketentuan
                        </Link>
                        <Link
                            href="/privacy"
                            className="hover:text-foreground transition-colors"
                        >
                            Privasi
                        </Link>
                        <Link
                            href="/faq"
                            className="hover:text-foreground transition-colors"
                        >
                            FAQ
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
}
