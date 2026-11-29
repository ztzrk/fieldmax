import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function FieldDetailSkeleton() {
    return (
        <div className="container max-w-[1360px] mx-auto py-6 sm:py-8 px-4 md:px-6 min-h-screen bg-background pb-28 lg:pb-20">
            {/* Breadcrumb & Share bar */}
            <div className="mb-5 flex items-center justify-between gap-4">
                <Skeleton className="h-5 w-60 rounded-md" />
                <Skeleton className="h-8 w-24 rounded-full" />
            </div>

            {/* Header */}
            <div className="mb-6 space-y-2.5">
                <Skeleton className="h-10 w-2/3 max-w-xl rounded-lg" />
                <Skeleton className="h-5 w-96 max-w-full rounded-md" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10">
                {/* Left Column */}
                <div className="lg:col-span-8 space-y-8">
                    <Skeleton className="w-full h-[260px] md:h-[400px] rounded-2xl" />

                    <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
                        <Skeleton className="h-6 w-48 rounded" />
                        <Skeleton className="h-4 w-full rounded" />
                        <Skeleton className="h-4 w-5/6 rounded" />
                    </div>

                    <div className="space-y-4">
                        <Skeleton className="h-7 w-56 rounded" />
                        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
                            {Array.from({ length: 7 }).map((_, i) => (
                                <Skeleton key={i} className="h-20 rounded-xl" />
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-4">
                    <Card className="rounded-2xl border-border shadow-lg p-6 space-y-5">
                        <CardHeader className="p-0 space-y-2">
                            <Skeleton className="h-4 w-28 rounded" />
                            <Skeleton className="h-9 w-48 rounded" />
                            <Skeleton className="h-9 w-full rounded-xl" />
                        </CardHeader>
                        <CardContent className="p-0 space-y-4">
                            <div className="grid grid-cols-3 gap-2">
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <Skeleton
                                        key={i}
                                        className="h-12 rounded-xl"
                                    />
                                ))}
                            </div>
                            <Skeleton className="h-12 w-full rounded-xl" />
                            <Skeleton className="h-24 w-full rounded-xl" />
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
