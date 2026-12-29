import type { MetadataRoute } from "next";

const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://fieldmax.vercel.app"
).replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
    const routes = [
        { path: "/", priority: 1.0, changeFrequency: "daily" as const },
        { path: "/fields", priority: 0.9, changeFrequency: "daily" as const },
        { path: "/venues", priority: 0.9, changeFrequency: "daily" as const },
        { path: "/renters", priority: 0.7, changeFrequency: "weekly" as const },
        { path: "/about", priority: 0.6, changeFrequency: "monthly" as const },
        {
            path: "/pricing",
            priority: 0.7,
            changeFrequency: "monthly" as const,
        },
        { path: "/faq", priority: 0.6, changeFrequency: "monthly" as const },
        { path: "/terms", priority: 0.4, changeFrequency: "yearly" as const },
        { path: "/privacy", priority: 0.4, changeFrequency: "yearly" as const },
    ];

    const now = new Date();
    return routes.map((route) => ({
        url: `${siteUrl}${route.path}`,
        lastModified: now,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
    }));
}
