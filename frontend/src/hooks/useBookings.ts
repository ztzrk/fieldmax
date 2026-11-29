import {
    useQuery,
    useMutation,
    useQueryClient,
    keepPreviousData,
} from "@tanstack/react-query";
import BookingService from "@/services/booking.service";
import FieldService from "@/services/field.service";
import RenterService from "@/services/renter.service";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { BackendErrorResponse } from "@/types/error";
import {
    AvailabilityDetails,
    BookingFormSchema,
    BookingQuerySchema,
    CancelBooking,
    ProcessRefund,
    RescheduleBooking,
    SubmitRefundAccount,
} from "@/lib/schema/booking.schema";
import { queryKeys } from "@/lib/queryKeys";
import { toCsvParam } from "@/lib/utils";

function extractErrorMessage(error: AxiosError<BackendErrorResponse>, fallback: string) {
    return (
        error.response?.data?.error?.message ||
        error.response?.data?.message ||
        (error.request
            ? "Tidak dapat terhubung ke server. Periksa koneksi Anda."
            : error.message) ||
        fallback
    );
}

export function useFieldAvailability(
    fieldId: string,
    date: string,
    excludeBookingId?: string
) {
    return useQuery({
        queryKey: queryKeys.bookings.availability(
            fieldId,
            date,
            excludeBookingId,
            false
        ),
        queryFn: async () => {
            const response = await FieldService.getAvailability(
                fieldId,
                date,
                excludeBookingId,
                false
            );
            return response.data as string[];
        },
        enabled: !!fieldId && !!date,
    });
}

export function useFieldAvailabilityMeta(
    fieldId: string,
    date: string,
    excludeBookingId?: string
) {
    return useQuery({
        queryKey: queryKeys.bookings.availability(
            fieldId,
            date,
            excludeBookingId,
            true
        ),
        queryFn: async () => {
            const response = await FieldService.getAvailability(
                fieldId,
                date,
                excludeBookingId,
                true
            );
            return response.data as AvailabilityDetails;
        },
        enabled: !!fieldId && !!date,
    });
}

export function useCreateBooking() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (data: BookingFormSchema) => {
            const response = await BookingService.create(data);
            return response.data;
        },
        onSuccess: () => {
            toast.success("Pemesanan dibuat. Silakan selesaikan pembayaran.");
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            let errorMessage = "Gagal membuat pemesanan.";
            if (error.response?.data?.message) {
                errorMessage = error.response.data.message;
            } else if (error.request) {
                errorMessage =
                    "Tidak dapat terhubung ke server. Periksa koneksi Anda.";
            } else {
                errorMessage = error.message;
            }
            toast.error(errorMessage);
        },
    });
}

export function useGetBookings(
    page: number,
    limit: number,
    search?: string,
    sortBy?: string,
    sortOrder?: "asc" | "desc",
    status?: string | string[],
    paymentStatus?: string | string[]
) {
    const statusParam = toCsvParam(status);
    const paymentStatusParam = toCsvParam(paymentStatus);

    return useQuery({
        queryKey: queryKeys.bookings.list({
            page,
            limit,
            search,
            status: statusParam,
            paymentStatus: paymentStatusParam,
            sortBy,
            sortOrder,
        }),
        queryFn: async () => {
            return BookingService.getAll({
                page,
                limit,
                search,
                status: statusParam,
                paymentStatus: paymentStatusParam,
                sortBy,
                sortOrder,
            });
        },
        placeholderData: keepPreviousData,
        refetchInterval: 60000, // Refetch every minute to update status
    });
}

export function useGetBookingById(
    id: string,
    options?: {
        refetchInterval?:
            | number
            | false
            | ((query: any) => number | false);
    }
) {
    return useQuery({
        queryKey: queryKeys.bookings.detail(id),
        queryFn: async () => {
            const response = await BookingService.getById(id);
            return response.data;
        },
        enabled: !!id,
        refetchInterval: options?.refetchInterval,
    });
}

export function useCheckInBooking() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (code: string) => RenterService.checkInBooking(code),
        onSuccess: () => {
            toast.success("Check-in berhasil! Kehadiran pengguna tercatat.");
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            const msg = extractErrorMessage(error, "Gagal melakukan check-in.");
            toast.error(msg);
        },
    });
}

export function useRequestReschedule(bookingId: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: RescheduleBooking) =>
            BookingService.requestReschedule(bookingId, data),
        onSuccess: () => {
            toast.success("Pengajuan perubahan jadwal berhasil dikirim.", {
                description:
                    "Menunggu persetujuan Mitra. Anda akan mendapat notifikasi melalui email.",
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings.detail(bookingId),
            });
            queryClient.invalidateQueries({
                queryKey: ["renter-reschedules"],
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(
                    error,
                    "Gagal mengajukan perubahan jadwal."
                )
            );
        },
    });
}

export function useCancelRescheduleRequest(bookingId: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (requestId: string) =>
            BookingService.cancelRescheduleRequest(bookingId, requestId),
        onSuccess: () => {
            toast.success("Pengajuan perubahan jadwal berhasil dibatalkan.");
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings.detail(bookingId),
            });
            queryClient.invalidateQueries({
                queryKey: ["renter-reschedules"],
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(
                    error,
                    "Gagal membatalkan pengajuan perubahan jadwal."
                )
            );
        },
    });
}

export function useRenterRescheduleRequests(params: {
    page: number;
    limit: number;
    status?: string | string[];
    search?: string;
}) {
    const statusParam = toCsvParam(params.status);
    return useQuery({
        queryKey: queryKeys.bookings.renterReschedules({
            page: params.page,
            limit: params.limit,
            status: statusParam,
            search: params.search,
        }),
        queryFn: () =>
            RenterService.getRescheduleRequests({
                page: params.page,
                limit: params.limit,
                status: statusParam,
                search: params.search,
            }),
        placeholderData: keepPreviousData,
        refetchInterval: 60000,
    });
}

export function useApproveRescheduleRequest() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (requestId: string) =>
            RenterService.approveRescheduleRequest(requestId),
        onSuccess: () => {
            toast.success("Pengajuan perubahan jadwal disetujui.");
            queryClient.invalidateQueries({
                queryKey: ["renter-reschedules"],
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(
                    error,
                    "Gagal menyetujui pengajuan perubahan jadwal."
                )
            );
        },
    });
}

export function useRejectRescheduleRequest() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            requestId,
            rejectionReason,
        }: {
            requestId: string;
            rejectionReason: string;
        }) =>
            RenterService.rejectRescheduleRequest(requestId, rejectionReason),
        onSuccess: () => {
            toast.success("Pengajuan perubahan jadwal ditolak.");
            queryClient.invalidateQueries({
                queryKey: ["renter-reschedules"],
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(
                    error,
                    "Gagal menolak pengajuan perubahan jadwal."
                )
            );
        },
    });
}

export function useCancelBooking(bookingId: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data?: CancelBooking) =>
            BookingService.cancel(bookingId, data),
        onSuccess: (_, variables) => {
            toast.success(
                variables?.bankName
                    ? "Pemesanan dibatalkan & pengajuan refund telah dibuat."
                    : "Pemesanan berhasil dibatalkan."
            );
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings.detail(bookingId),
            });
            queryClient.invalidateQueries({
                queryKey: ["admin-refunds"],
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(error, "Gagal membatalkan pemesanan.")
            );
        },
    });
}

export function useSubmitRefundAccount(bookingId: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: SubmitRefundAccount) =>
            BookingService.submitRefundAccount(bookingId, data),
        onSuccess: () => {
            toast.success("Data rekening tujuan refund berhasil disimpan.");
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings.detail(bookingId),
            });
            queryClient.invalidateQueries({
                queryKey: ["admin-refunds"],
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(
                    error,
                    "Gagal menyimpan data rekening tujuan refund."
                )
            );
        },
    });
}

export function useRenterCancelBooking() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            bookingId,
            reason,
        }: {
            bookingId: string;
            reason: string;
        }) => RenterService.cancelBooking(bookingId, reason),
        onSuccess: () => {
            toast.success("Pemesanan berhasil dibatalkan.", {
                description:
                    "Pelanggan telah diberitahu melalui email untuk proses refund 100%.",
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
            queryClient.invalidateQueries({
                queryKey: ["renter-reschedules"],
            });
            queryClient.invalidateQueries({
                queryKey: ["admin-refunds"],
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(error, "Gagal membatalkan pemesanan.")
            );
        },
    });
}

export function useAdminRefunds(params: {
    page: number;
    limit: number;
    status?: string | string[];
    search?: string;
}) {
    const statusParam = toCsvParam(params.status);
    return useQuery({
        queryKey: queryKeys.bookings.adminRefunds({
            page: params.page,
            limit: params.limit,
            status: statusParam,
            search: params.search,
        }),
        queryFn: () =>
            BookingService.getAllRefunds({
                page: params.page,
                limit: params.limit,
                status: statusParam,
                search: params.search,
            }),
        placeholderData: keepPreviousData,
        refetchInterval: 60000,
    });
}

export function useProcessRefund() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            refundId,
            data,
        }: {
            refundId: string;
            data: ProcessRefund;
        }) => BookingService.processRefund(refundId, data),
        onSuccess: () => {
            toast.success("Refund berhasil ditandai selesai.");
            queryClient.invalidateQueries({
                queryKey: ["admin-refunds"],
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.bookings._def,
            });
        },
        onError: (error: AxiosError<BackendErrorResponse>) => {
            toast.error(
                extractErrorMessage(error, "Gagal memproses pengembalian dana.")
            );
        },
    });
}
