"use client";

import { useAuth } from "@/context/AuthContext";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, ReactNode } from "react";
import { FullScreenLoader } from "@/components/FullScreenLoader";

interface AuthGuardProps {
    children: ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
    const { user, isLoading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (!isLoading && !user) {
            const target = pathname
                ? `/login?redirect=${encodeURIComponent(pathname)}`
                : "/login";
            router.replace(target);
        }
    }, [user, isLoading, pathname, router]);

    if (isLoading) {
        return <FullScreenLoader />;
    }

    if (!user) {
        return <FullScreenLoader />; // Keep showing loader while redirecting
    }

    return <>{children}</>;
}
