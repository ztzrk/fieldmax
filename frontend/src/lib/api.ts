import axios from "axios";

export const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api",
    headers: {
        "Content-Type": "application/json",
    },
    withCredentials: true,
});

// Global response interceptor to handle session expiration (401 Unauthorized)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (
            error.response?.status === 401 &&
            typeof window !== "undefined"
        ) {
            const requestUrl = error.config?.url || "";
            // Do not redirect on initial session-check (/auth/me) or explicit login attempts
            const isAuthCheck =
                requestUrl.includes("/auth/me") ||
                requestUrl.includes("/auth/login");

            const currentPath = window.location.pathname;
            const publicPrefixes = [
                "/login",
                "/register",
                "/forgot-password",
                "/reset-password",
                "/verify-email",
                "/fields",
                "/venues",
                "/renters",
                "/search",
                "/about",
                "/faq",
                "/pricing",
                "/privacy",
                "/terms",
            ];
            const isPublicPage =
                currentPath === "/" ||
                publicPrefixes.some(
                    (prefix) =>
                        currentPath === prefix ||
                        currentPath.startsWith(`${prefix}/`)
                );

            if (!isAuthCheck && !isPublicPage) {
                const loginTarget = `/login?expired=1&redirect=${encodeURIComponent(
                    currentPath
                )}`;
                window.location.replace(loginTarget);
            }
        }
        return Promise.reject(error);
    }
);
