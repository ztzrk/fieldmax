import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from "@/components/ui/carousel";
import { FieldCard } from "@/components/fields/FieldCard";
import { FieldResponseSchema } from "@/lib/schema/field.schema";

interface FeaturedFieldsProps {
    fields: FieldResponseSchema[];
}

/**
 * FeaturedFields Component
 *
 * Carousel section displaying top-rated fields across venues.
 */
export function FeaturedFields({ fields }: FeaturedFieldsProps) {
    if (!fields || fields.length === 0) return null;

    return (
        <section className="w-full py-10 md:py-12 bg-background">
            <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 space-y-6">
                <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                            Lapangan dengan Ulasan Terbaik
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Rekomendasi lapangan berdasarkan penilaian pemain.
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="gap-1.5 group shrink-0 text-xs sm:text-sm"
                    >
                        <Link href="/fields">
                            Lihat Semua
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                    </Button>
                </div>

                <div className="sm:px-10">
                    <Carousel
                        opts={{
                            align: "start",
                            loop: true,
                        }}
                        className="w-full"
                    >
                        <CarouselContent className="-ml-4">
                            {fields.map((field) => (
                                <CarouselItem
                                    key={field.id}
                                    className="pl-4 basis-[84%] sm:basis-1/2 lg:basis-1/3 xl:basis-1/4"
                                >
                                    <FieldCard field={field} />
                                </CarouselItem>
                            ))}
                        </CarouselContent>
                        <CarouselPrevious className="hidden sm:inline-flex -left-10" />
                        <CarouselNext className="hidden sm:inline-flex -right-10" />
                    </Carousel>
                </div>
            </div>
        </section>
    );
}
