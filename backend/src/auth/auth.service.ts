import { User, UserProfile } from "@prisma/client";
import {
    RegisterInput as RegisterUser,
    LoginInput as LoginUser,
} from "@fieldmax/shared";
import { randomBytes, randomInt } from "crypto";
import prisma from "../db";
import {
    ConflictError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
    ValidationError,
} from "../utils/errors";
import { sendVerificationEmail, sendPasswordResetEmail } from "../lib/mailer";
import bcrypt from "bcryptjs";
import { config } from "../config/env";

export class AuthService {
    public async register(
        userData: RegisterUser
    ): Promise<Omit<User, "password">> {
        if (userData.role === "ADMIN") {
            throw new ForbiddenError(
                "Admin role cannot be registered through this public endpoint."
            );
        }

        const findUser = await prisma.user.findUnique({
            where: { email: userData.email },
        });
        if (findUser) {
            throw new ConflictError(
                `This email ${userData.email} already exists.`
            );
        }

        const hashedPassword = await bcrypt.hash(userData.password, 10);
        const verificationCode = randomInt(100000, 1000000).toString();
        const verificationCodeExpiresAt = new Date(
            Date.now() + config.VERIFICATION_CODE_EXPIRES_IN_MS
        );

        const { confirmPassword, ...restUserData } = userData;

        const createdUser = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    ...restUserData,
                    password: hashedPassword,
                    isVerified: false,
                },
            });

            await tx.verificationToken.create({
                data: {
                    identifier: user.email,
                    token: verificationCode,
                    expires: verificationCodeExpiresAt,
                },
            });

            return user;
        });

        await sendVerificationEmail(createdUser.email, verificationCode);

        const { password, ...userWithoutPassword } = createdUser;
        return userWithoutPassword;
    }

    public async login(userData: LoginUser): Promise<{
        sessionId: string;
        user: Omit<User, "password"> & { profile: UserProfile | null };
    }> {
        const findUser = await prisma.user.findUnique({
            where: { email: userData.email },
            include: { profile: true },
        });
        if (!findUser) {
            throw new UnauthorizedError(
                "Invalid credentials, please try again."
            );
        }

        const isPasswordMatching = await bcrypt.compare(
            userData.password,
            findUser.password
        );
        if (!isPasswordMatching) {
            throw new UnauthorizedError(
                "Invalid credentials, please try again."
            );
        }

        if (!findUser.isVerified) {
            throw new ForbiddenError(
                "Email not verified. Please verify your email."
            );
        }

        const sessionId = randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + config.SESSION_EXPIRES_IN_MS);

        await prisma.session.create({
            data: {
                id: sessionId,
                userId: findUser.id,
                expiresAt: expiresAt,
            },
        });

        const { password, ...userWithoutPassword } = findUser;
        return { sessionId, user: userWithoutPassword };
    }

    public async verifyEmail(email: string, code: string): Promise<void> {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) throw new NotFoundError("User not found.");

        if (user.isVerified) return;

        const verificationToken = await prisma.verificationToken.findFirst({
            where: {
                identifier: email,
                token: code,
            },
        });

        if (!verificationToken || verificationToken.expires < new Date()) {
            throw new ValidationError("Invalid or expired verification code.");
        }

        await prisma.$transaction([
            prisma.user.update({
                where: { id: user.id },
                data: { isVerified: true },
            }),
            prisma.verificationToken.delete({
                where: {
                    identifier_token: {
                        identifier: email,
                        token: code,
                    },
                },
            }),
        ]);
    }

    public async resendCode(email: string): Promise<void> {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) throw new NotFoundError("User not found.");
        if (user.isVerified) throw new ConflictError("Email already verified.");

        const verificationCode = randomInt(100000, 1000000).toString();
        const verificationCodeExpiresAt = new Date(
            Date.now() + config.VERIFICATION_CODE_EXPIRES_IN_MS
        );

        // Delete existing tokens for this user to avoid duplicates if any (though identifier is part of composite unique)
        await prisma.verificationToken.deleteMany({
            where: { identifier: email },
        });

        await prisma.verificationToken.create({
            data: {
                identifier: email,
                token: verificationCode,
                expires: verificationCodeExpiresAt,
            },
        });

        await sendVerificationEmail(email, verificationCode);
    }

    public async logout(sessionId: string): Promise<void> {
        await prisma.session
            .delete({
                where: { id: sessionId },
            })
            .catch(() => {});
    }

    public async forgotPassword(email: string): Promise<void> {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            // Return silently to prevent user email enumeration (OWASP)
            return;
        }

        const resetToken = randomBytes(32).toString("hex");
        const resetTokenExpiry = new Date(
            Date.now() + config.RESET_TOKEN_EXPIRES_IN_MS
        );

        // Invalidate old tokens
        await prisma.resetToken.deleteMany({
            where: { userId: user.id },
        });

        await prisma.resetToken.create({
            data: {
                token: resetToken,
                expires: resetTokenExpiry,
                userId: user.id,
            },
        });

        await sendPasswordResetEmail(email, resetToken);
    }

    public async resetPassword(
        resetData: import("@fieldmax/shared").ResetPasswordInput
    ): Promise<void> {
        const { token, password, confirmPassword } = resetData;

        if (password !== confirmPassword) {
            throw new ValidationError("Passwords do not match.");
        }

        const existingToken = await prisma.resetToken.findUnique({
            where: { token },
        });

        if (!existingToken || existingToken.expires < new Date()) {
            throw new ValidationError("Invalid or expired reset token.");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await prisma.$transaction([
            prisma.user.update({
                where: { id: existingToken.userId },
                data: {
                    password: hashedPassword,
                },
            }),
            prisma.resetToken.delete({
                where: { id: existingToken.id },
            }),
            prisma.session.deleteMany({
                where: { userId: existingToken.userId },
            }),
        ]);
    }
}
