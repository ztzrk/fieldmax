"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { UserNav } from "@/components/shared/UserNav";
import { Button } from "@/components/ui/button";
import {
    Building2,
    CalendarCheck,
    LayoutDashboard,
    LifeBuoy,
    MapPin,
    Menu,
    Search,
    Trophy,
    X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Navbar Component
 *
 * Clean, modern navigation header aligned with the 1400px page grid,
 * featuring crisp bottom-indicator nav links, contextual quick-search
 * on non-home routes, role shortcuts, and a responsive mobile drawer.
 */
export function Navbar() {
    const { user, isLoading: isAuthLoading } = useAuth();
    const pathname = usePathname();
    const router = useRouter();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    const navItems = [
        {
            href: "/fields",
            label: "Lapangan",
            icon: Trophy,
            active: pathname.startsWith("/fields"),
        },
        {
            href: "/venues",
            label: "Tempat Olahraga",
            icon: MapPin,
            active: pathname.startsWith("/venues"),
        },
        {
            href: "/renters",
            label: "Mitra",
            icon: Building2,
            active: pathname.startsWith("/renters"),
        },
        ...(user
            ? [
                  ...(user.role === "USER"
                      ? [
                            {
                                href: "/bookings",
                                label: "Pesanan Saya",
                                icon: CalendarCheck,
                                active: pathname.startsWith("/bookings"),
                            },
                        ]
                      : []),
                  {
                      href:
                          user.role === "ADMIN"
                              ? "/admin/reports"
                              : user.role === "RENTER"
                                ? "/renter/reports"
                                : "/reports",
                      label: "Bantuan",
                      icon: LifeBuoy,
                      active:
                          pathname.startsWith("/reports") ||
                          pathname.startsWith("/renter/reports") ||
                          pathname.startsWith("/admin/reports"),
                  },
              ]
            : []),
    ];

    const dashboardHref =
        user?.role === "ADMIN"
            ? "/admin/dashboard"
            : user?.role === "RENTER"
              ? "/renter/dashboard"
              : null;

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();
        setMobileMenuOpen(false);
        if (trimmed) {
            router.push(`/fields?search=${encodeURIComponent(trimmed)}`);
        } else {
            router.push("/fields");
        }
    };

    return (
        <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75">
            <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-4 md:px-6">
                {/* Left: Brand & Clean Editorial Navigation */}
                <div className="flex h-full items-center gap-5 lg:gap-6 min-w-0">
                    <Link
                        href="/"
                        className="flex items-center shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                        onClick={() => setMobileMenuOpen(false)}
                    >
                        <div className="relative h-10 w-28 sm:h-11 sm:w-32 transition-transform duration-200 group-hover:scale-[1.02]">
                            <Image
                                src="/logo.svg"
                                alt="FieldMax Logo"
                                fill
                                className="object-contain object-left"
                                loading="eager"
                            />
                        </div>
                    </Link>

                    <div className="hidden md:block h-5 w-px bg-border/80 shrink-0" />

                    <nav
                        aria-label="Navigasi utama"
                        className="hidden md:flex h-full items-center gap-1"
                    >
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "relative flex h-full items-center px-3 text-sm font-medium transition-colors whitespace-nowrap",
                                    item.active
                                        ? "text-foreground font-semibold"
                                        : "text-muted-foreground hover:text-foreground"
                                )}
                            >
                                <span>{item.label}</span>
                                {item.active && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-primary"
                                    />
                                )}
                            </Link>
                        ))}
                    </nav>
                </div>

                {/* Right: Contextual Search, Dashboard, Auth / User Menu */}
                <div className="flex items-center gap-2.5 shrink-0">
                    {pathname !== "/" && (
                        <form
                            onSubmit={handleSearch}
                            className="hidden lg:flex w-60 xl:w-72 h-9 items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 focus-within:bg-background focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-all"
                        >
                            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <input
                                type="text"
                                aria-label="Cari lapangan olahraga"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari lapangan..."
                                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                            />
                            {searchQuery.trim().length > 0 && (
                                <button
                                    type="submit"
                                    className="text-xs font-semibold text-primary hover:underline shrink-0"
                                >
                                    Cari
                                </button>
                            )}
                        </form>
                    )}

                    {dashboardHref && (
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="hidden sm:inline-flex h-9 rounded-xl gap-1.5 border-border bg-card hover:bg-muted/60 text-foreground"
                        >
                            <Link href={dashboardHref}>
                                <LayoutDashboard className="h-3.5 w-3.5 text-primary" />
                                Dashboard
                            </Link>
                        </Button>
                    )}

                    {isAuthLoading ? (
                        <div className="h-9 w-24 animate-pulse rounded-xl bg-muted" />
                    ) : user ? (
                        <UserNav />
                    ) : (
                        <div className="hidden sm:flex items-center gap-2">
                            <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="h-9 rounded-xl px-3.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                            >
                                <Link href="/login">Masuk</Link>
                            </Button>
                            <Button
                                size="sm"
                                asChild
                                className="h-9 rounded-xl px-4 text-sm font-semibold"
                            >
                                <Link href="/register">Daftar</Link>
                            </Button>
                        </div>
                    )}

                    <Button
                        variant="outline"
                        size="icon"
                        className="md:hidden h-9 w-9 rounded-xl bg-card"
                        onClick={() => setMobileMenuOpen((prev) => !prev)}
                        aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
                    >
                        {mobileMenuOpen ? (
                            <X className="h-4 w-4" />
                        ) : (
                            <Menu className="h-4 w-4" />
                        )}
                    </Button>
                </div>
            </div>

            {/* Mobile Drawer Menu */}
            {mobileMenuOpen && (
                <div className="md:hidden border-t border-border bg-card px-4 py-4 space-y-3 shadow-md">
                    {pathname !== "/" && (
                        <form
                            onSubmit={handleSearch}
                            className="flex h-10 items-center gap-2 rounded-xl border border-input bg-background px-3 focus-within:border-primary"
                        >
                            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                            <input
                                type="text"
                                aria-label="Cari lapangan olahraga"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari lapangan..."
                                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                            />
                            <Button
                                type="submit"
                                size="sm"
                                className="h-7 rounded-lg px-3 text-xs shrink-0"
                            >
                                Cari
                            </Button>
                        </form>
                    )}

                    <nav className="flex flex-col gap-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={cn(
                                        "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                                        item.active
                                            ? "bg-primary/10 text-primary font-semibold"
                                            : "text-foreground hover:bg-muted/60"
                                    )}
                                >
                                    <Icon className="h-4 w-4" />
                                    {item.label}
                                </Link>
                            );
                        })}
                        {dashboardHref && (
                            <Link
                                href={dashboardHref}
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-primary bg-primary/5 hover:bg-primary/10 transition-colors"
                            >
                                <LayoutDashboard className="h-4 w-4" />
                                Dashboard
                            </Link>
                        )}
                    </nav>

                    {!isAuthLoading && !user && (
                        <div className="pt-3 border-t border-border grid grid-cols-2 gap-2">
                            <Button
                                variant="outline"
                                asChild
                                className="w-full rounded-xl"
                            >
                                <Link
                                    href="/login"
                                    onClick={() => setMobileMenuOpen(false)}
                                >
                                    Masuk
                                </Link>
                            </Button>
                            <Button asChild className="w-full rounded-xl">
                                <Link
                                    href="/register"
                                    onClick={() => setMobileMenuOpen(false)}
                                >
                                    Daftar
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </header>
    );
}
