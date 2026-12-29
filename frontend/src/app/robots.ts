import type { MetadataRoute } from "next";

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://fieldmax.vercel.app";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: "*",
                allow: [
                    "/",
                    "/fields",
                    "/venues",
                    "/renters",
                    "/about",
                    "/pricing",
                    "/faq",
                    "/terms",
                    "/privacy",
                ],
                disallow: [
                    "/admin",
                    "/renter",
                    "/profile",
                    "/bookings",
                    "/reports",
                    "/api",
                ],
            },
        ],
        sitemap: `${siteUrl.replace(/\/$/, "")}/sitemap.xml`,
    };
}
