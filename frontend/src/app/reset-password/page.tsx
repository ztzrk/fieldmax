"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { InputField } from "@/components/shared/form/InputField";
import {
    ResetPasswordFormInput as ResetPasswordSchema,
    resetPasswordFormSchema as resetPasswordSchema,
} from "@fieldmax/shared";
import { useResetPassword } from "@/hooks/auth.hooks";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

function ResetPasswordForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get("token");

    useEffect(() => {
        if (!token) {
            toast.error("Token tidak valid atau tidak ditemukan");
            router.push("/login");
        }
    }, [token, router]);

    const { mutate: resetPassword, isPending } = useResetPassword();

    const form = useForm<ResetPasswordSchema>({
        resolver: zodResolver(resetPasswordSchema),
        defaultValues: { password: "", confirmPassword: "" },
    });

    function onSubmit(values: ResetPasswordSchema) {
        if (!token) return;
        resetPassword({ ...values, token });
    }

    if (!token) return null;

    return (
        <AuthLayout
            title="Atur Ulang Kata Sandi"
            description="Buat kata sandi baru yang kuat untuk mengamankan akun Anda"
            quote="Disiplin hari ini membuka jalan menuju performa terbaik di lapangan."
            author="FieldMax"
        >
            <Form {...form}>
                <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="space-y-6"
                >
                    <InputField
                        control={form.control}
                        name="password"
                        label="Kata Sandi Baru"
                        placeholder="••••••••"
                        type="password"
                        required
                    />
                    <InputField
                        control={form.control}
                        name="confirmPassword"
                        label="Konfirmasi Kata Sandi"
                        placeholder="••••••••"
                        type="password"
                        required
                    />
                    <Button
                        type="submit"
                        className="w-full h-11"
                        disabled={isPending}
                    >
                        {isPending ? "Memproses..." : "Simpan Kata Sandi Baru"}
                    </Button>
                </form>
            </Form>

            <p className="text-center text-sm text-muted-foreground">
                <Link
                    href="/login"
                    className="hover:text-primary underline underline-offset-4"
                >
                    Kembali ke Halaman Masuk
                </Link>
            </p>
        </AuthLayout>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
                    Memuat...
                </div>
            }
        >
            <ResetPasswordForm />
        </Suspense>
    );
}
