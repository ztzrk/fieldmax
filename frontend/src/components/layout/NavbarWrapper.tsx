"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";

const HIDDEN_NAVBAR_PREFIXES = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/admin",
    "/renter",
    "/search",
];

/**
 * NavbarWrapper Component
 *
 * Conditional wrapper for the Navbar. Hides the Navbar on authentication,
 * dashboard, and dedicated search routes where a different layout is used.
 */
export function NavbarWrapper() {
    const pathname = usePathname();

    const shouldHideNavbar = HIDDEN_NAVBAR_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

    if (shouldHideNavbar) {
        return null;
    }

    return <Navbar />;
}
