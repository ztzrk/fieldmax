"use client";

import { useParams, useSearchParams } from "next/navigation";
import {
    useGetFieldById,
    useUpdateField,
    useUploadFieldPhotos,
} from "@/hooks/useFields";
import { FullScreenLoader } from "@/components/FullScreenLoader";
import { Separator } from "@/components/ui/separator";
import { FieldForm } from "@/components/shared/fields/FieldForm";
import { PageHeader } from "../../../components/PageHeader";
import {
    FieldDetailResponseSchema,
    FieldFormSchema,
} from "@/lib/schema/field.schema";
import { FieldStatusUpdater } from "./components/FieldStatusUpdater";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldPhotoGallery } from "./components/FieldPhotoGallery";
import { ImageUploader } from "@/components/shared/form/ImageUploader";
import { ScheduleDisplay } from "@/components/shared/fields/ScheduleDisplay";

/**
 * Admin Field Detail Page.
 * Allows viewing and editing field details, photos, and status (approve/reject).
 */
export default function EditFieldPage() {
    const params = useParams();
    const fieldId = Array.isArray(params.fieldId)
        ? params.fieldId[0]
        : params.fieldId;

    const searchParams = useSearchParams();
    const fromVenueId = searchParams.get("fromVenue");

    const backHref = fromVenueId
        ? `/admin/venues/${fromVenueId}/edit`
        : "/admin/venues";

    const {
        data: field,
        isLoading,
        isError,
    } = useGetFieldById(fieldId || "");
    const { mutate: updateField, isPending } = useUpdateField(
        fieldId || ""
    );
    const { mutateAsync: uploadPhotos, isPending: isUploading } =
        useUploadFieldPhotos(fieldId || "");

    if (!fieldId) {
        return <FullScreenLoader />;
    }

    const handleFormSubmit = (data: FieldFormSchema) => {
        updateField(data);
    };

    const handleUpload = async (files: File[]) => {
        await uploadPhotos(files);
    };

    if (isLoading) return <FullScreenLoader />;
    if (isError || !field)
        return (
            <p className="text-destructive">
                Gagal memuat: Lapangan tidak ditemukan.
            </p>
        );

    return (
        <div className="space-y-8">
            <PageHeader
                backHref={backHref}
                title={`Edit Lapangan: ${field.name}`}
            />

            <Separator />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="md:col-span-2 space-y-8">
                    <Card>
                        <CardHeader>
                            <CardTitle>Detail Lapangan</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <FieldForm
                                key={field.id}
                                initialData={{
                                    ...field,
                                    venueId: field.venue.id,
                                }}
                                venuePolicy={field.venue}
                                onSubmit={handleFormSubmit}
                                isPending={isPending}
                            />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Galeri Foto</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <FieldPhotoGallery
                                photos={field.photos || []}
                                fieldId={fieldId}
                            />
                        </CardContent>
                    </Card>
                </div>
                <div className="space-y-6">
                    <FieldStatusUpdater
                        field={field as FieldDetailResponseSchema}
                        role="ADMIN"
                    />
                    <Card>
                        <CardHeader>
                            <CardTitle>Tambah Foto Baru</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ImageUploader
                                onUpload={handleUpload}
                                isUploading={isUploading}
                            />
                        </CardContent>
                    </Card>
                    <div>
                        <h2 className="text-lg font-semibold mb-4">
                            Jadwal Mingguan
                        </h2>
                        <Card>
                            <CardContent className="pt-6">
                                <ScheduleDisplay
                                    schedules={field.venue.schedules || []}
                                />
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}
