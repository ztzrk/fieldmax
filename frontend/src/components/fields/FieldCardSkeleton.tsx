import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function FieldCardSkeleton() {
    return (
        <Card className="h-full flex flex-col p-0 overflow-hidden border-border/50 bg-card">
            <div className="aspect-[4/3] w-full relative">
                <Skeleton className="h-full w-full rounded-none" />
            </div>
            <CardContent className="p-4 flex flex-col flex-1 gap-3">
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-4/5 rounded" />
                    <Skeleton className="h-3.5 w-3/5 rounded" />
                </div>
                <div className="mt-auto pt-3 flex items-end justify-between border-t border-border/50">
                    <div className="space-y-1">
                        <Skeleton className="h-3 w-14 rounded" />
                        <Skeleton className="h-5 w-28 rounded" />
                    </div>
                    <Skeleton className="h-4 w-14 rounded" />
                </div>
            </CardContent>
        </Card>
    );
}
