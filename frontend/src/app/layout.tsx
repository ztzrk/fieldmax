import type { Metadata } from "next";
import "@fontsource/inter";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/components/QueryClientProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ModeToggle } from "@/components/shared/ModeToggle";
import { NavbarWrapper } from "@/components/layout/NavbarWrapper";
import { ScrollToTop } from "@/components/layout/ScrollToTop";
import { Footer } from "@/components/shared/Footer";

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://fieldmax.vercel.app";

export const metadata: Metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: "FieldMax — Sewa Lapangan Olahraga",
        template: "%s | FieldMax",
    },
    description:
        "Platform pemesanan lapangan olahraga di Indonesia dengan jadwal langsung, tarif transparan, dan pembayaran digital terverifikasi.",
    icons: {
        icon: "/logo.svg",
        shortcut: "/logo.svg",
    },
    openGraph: {
        type: "website",
        locale: "id_ID",
        siteName: "FieldMax",
        title: "FieldMax — Sewa Lapangan Olahraga",
        description:
            "Cari lapangan, cek jadwal kosong secara langsung, dan pesan lapangan olahraga pilihan di sekitar Anda.",
    },
};

/**
 * RootLayout Component
 *
 * Global application layout. Sets up providers (Theme, Auth, Query),
 * fonts, skip-to-content navigation, and global UI elements like Navbar, Footer, and Toaster.
 */
export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="id" suppressHydrationWarning>
            <body className="font-sans">
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                >
                    <a
                        href="#main-content"
                        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                        Lewati ke konten utama
                    </a>
                    <QueryProvider>
                        <AuthProvider>
                            <ScrollToTop />
                            <NavbarWrapper />
                            <main
                                id="main-content"
                                className="min-h-screen bg-background"
                            >
                                {children}
                            </main>
                            <Footer />
                        </AuthProvider>
                    </QueryProvider>
                    <div className="fixed bottom-4 right-4 z-50">
                        <ModeToggle />
                    </div>
                    <Toaster />
                </ThemeProvider>
            </body>
        </html>
    );
}
