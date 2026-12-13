import { api } from "@/lib/api";
import {
    CreateFieldBlock,
    FieldFormSchema,
    FieldPricingRuleInput,
    FieldQuerySchema,
    UpdateField,
    UpsertFieldSchedules,
} from "@fieldmax/shared";

const FieldService = {
    getAll: async (params?: FieldQuerySchema | Record<string, any>) => {
        const response = await api.get("/fields", { params });
        return response.data;
    },
    getAllPublic: async (params?: FieldQuerySchema | Record<string, any>) => {
        const response = await api.get("/fields/public", { params });
        return response.data;
    },
    getById: async (
        id: string,
        params?: URLSearchParams | Record<string, any>
    ) => {
        const queryString = params ? `?${params.toString()}` : "";
        const response = await api.get(`/fields/${id}${queryString}`);
        return response.data;
    },
    create: async (data: FieldFormSchema) => {
        const response = await api.post("/fields", {
            ...data,
            schedules: [],
        });
        return response.data;
    },
    update: async (id: string, data: UpdateField | FieldFormSchema) => {
        const response = await api.put(`/fields/${id}`, data);
        return response.data;
    },
    delete: async (id: string) => {
        const response = await api.delete(`/fields/${id}`);
        return response.data;
    },
    deleteMultiple: async (ids: string[]) => {
        const response = await api.post("/fields/multiple", { ids });
        return response.data;
    },
    approve: async (id: string) => {
        const response = await api.patch(`/fields/${id}/approve`);
        return response.data;
    },
    reject: async (id: string, rejectionReason: string) => {
        const response = await api.patch(`/fields/${id}/reject`, {
            rejectionReason,
        });
        return response.data;
    },
    resubmit: async (id: string) => {
        const response = await api.patch(`/fields/${id}/resubmit`);
        return response.data;
    },
    uploadPhotos: async (fieldId: string, files: File[]) => {
        const formData = new FormData();
        files.forEach((file) => {
            formData.append("photos", file);
        });

        const response = await api.post(
            `/uploads/field/${fieldId}/photos`,
            formData,
            {
                headers: {
                    "Content-Type": "multipart/form-data",
                },
            }
        );
        return response.data;
    },
    deletePhoto: async (photoId: string) => {
        const response = await api.delete(`/fields/photos/${photoId}`);
        return response.data;
    },
    toggleClosure: async (id: string, isClosed: boolean) => {
        const response = await api.patch(`/fields/${id}/closure`, {
            isClosed,
        });
        return response.data;
    },
    getAvailability: async (
        fieldId: string,
        date: string,
        excludeBookingId?: string,
        includeMeta?: boolean
    ) => {
        const response = await api.get(`/fields/${fieldId}/availability`, {
            params: {
                date,
                ...(excludeBookingId ? { excludeBookingId } : {}),
                ...(includeMeta ? { includeMeta: "true" } : {}),
            },
        });
        return response.data;
    },
    upsertSchedules: async (fieldId: string, data: UpsertFieldSchedules) => {
        const response = await api.put(`/fields/${fieldId}/schedules`, data);
        return response.data;
    },
    createBlock: async (fieldId: string, data: CreateFieldBlock) => {
        const response = await api.post(`/fields/${fieldId}/blocks`, data);
        return response.data;
    },
    deleteBlock: async (fieldId: string, blockId: string) => {
        const response = await api.delete(
            `/fields/${fieldId}/blocks/${blockId}`
        );
        return response.data;
    },
    createPricingRule: async (
        fieldId: string,
        data: FieldPricingRuleInput
    ) => {
        const response = await api.post(
            `/fields/${fieldId}/pricing-rules`,
            data
        );
        return response.data;
    },
    updatePricingRule: async (
        fieldId: string,
        ruleId: string,
        data: FieldPricingRuleInput
    ) => {
        const response = await api.put(
            `/fields/${fieldId}/pricing-rules/${ruleId}`,
            data
        );
        return response.data;
    },
    deletePricingRule: async (fieldId: string, ruleId: string) => {
        const response = await api.delete(
            `/fields/${fieldId}/pricing-rules/${ruleId}`
        );
        return response.data;
    },
};

export default FieldService;
