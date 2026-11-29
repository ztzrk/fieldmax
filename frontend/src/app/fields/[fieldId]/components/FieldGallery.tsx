"use client";

import { PhotoGalleryShowcase } from "@/components/shared/PhotoGalleryShowcase";
import { Trophy } from "lucide-react";

interface GalleryPhoto {
    id?: string;
    url: string;
}

interface FieldGalleryProps {
    photos: GalleryPhoto[];
    fieldName: string;
    sportTypeName: string;
}

export function FieldGallery({
    photos,
    fieldName,
    sportTypeName,
}: FieldGalleryProps) {
    return (
        <PhotoGalleryShowcase
            photos={photos}
            title={fieldName}
            subtitle={sportTypeName}
            emptyIcon={
                <Trophy className="h-20 w-20 text-muted-foreground/25" />
            }
        />
    );
}
