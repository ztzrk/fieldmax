"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { InputField } from "@/components/shared/form/InputField";
import {
    ForgotPasswordInput as ForgotPasswordSchema,
    forgotPasswordSchema,
} from "@fieldmax/shared";
import { useForgotPassword } from "@/hooks/auth.hooks";
import { AuthLayout } from "@/components/auth/AuthLayout";

export default function ForgotPasswordPage() {
    const { mutate: forgotPassword, isPending } = useForgotPassword();

    const form = useForm<ForgotPasswordSchema>({
        resolver: zodResolver(forgotPasswordSchema),
        defaultValues: { email: "" },
    });

    function onSubmit(values: ForgotPasswordSchema) {
        forgotPassword(values.email);
    }

    return (
        <AuthLayout
            title="Lupa Kata Sandi"
            description="Masukkan alamat email terdaftar untuk menerima tautan atur ulang kata sandi"
            quote="Setiap langkah kecil untuk kembali ke lapangan adalah awal dari kemenangan berikutnya."
            author="FieldMax"
        >
            <Form {...form}>
                <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="space-y-6"
                >
                    <InputField
                        control={form.control}
                        name="email"
                        label="Email"
                        placeholder="nama@contoh.com"
                        required
                    />
                    <Button
                        type="submit"
                        className="w-full h-11"
                        disabled={isPending}
                    >
                        {isPending ? "Memproses..." : "Kirim Tautan Atur Ulang"}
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
