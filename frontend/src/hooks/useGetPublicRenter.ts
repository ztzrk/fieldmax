import {
    useQuery,
    useInfiniteQuery,
    keepPreviousData,
} from "@tanstack/react-query";
import RenterService, { PublicRenterItem } from "@/services/renter.service";

interface PublicRentersPageResponse {
    data: PublicRenterItem[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export const useGetPublicRenters = (
    page: number = 1,
    limit: number = 12,
    search?: string
) => {
    return useQuery({
        queryKey: ["public-renters", { page, limit, search }],
        queryFn: () => RenterService.getPublicRenters({ page, limit, search }),
        placeholderData: keepPreviousData,
    });
};

export const useInfinitePublicRenters = (
    limit: number = 12,
    search?: string
) => {
    return useInfiniteQuery<PublicRentersPageResponse>({
        queryKey: ["public-renters-infinite", { limit, search }],
        initialPageParam: 1,
        queryFn: ({ pageParam }) =>
            RenterService.getPublicRenters({
                page: pageParam as number,
                limit,
                search,
            }),
        getNextPageParam: (lastPage) =>
            lastPage.meta.page < lastPage.meta.totalPages
                ? lastPage.meta.page + 1
                : undefined,
    });
};

export const useGetPublicRenter = (renterId: string) => {
    return useQuery({
        queryKey: ["public-renter", renterId],
        queryFn: async () => {
            const data = await RenterService.getPublicProfile(renterId);
            return data;
        },
        enabled: !!renterId,
    });
};
